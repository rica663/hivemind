
import * as fs from 'node:fs/promises';
import * as path from 'node:path';
import { fileURLToPath } from 'node:url';
import { TracingProcessor, Span, Trace } from '@openai/agents';
import { AgentSpanData, FunctionSpanData, GenerationSpanData, GuardrailSpanData, HandoffSpanData } from '@openai/agents';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export class DeepAuditProcessor implements TracingProcessor {
	private auditDir: string;
	private verboseFile: string = '';
	private simpleFile: string = '';
	private bufferVerbose: string[] = [];
	private bufferSimple: string[] = [];

	constructor(projectRoot: string) {
		this.auditDir = path.join(projectRoot, '.mempalace', 'audit');
	}

	async start() {
		await fs.mkdir(this.auditDir, { recursive: true });
		const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
		this.verboseFile = path.join(this.auditDir, `verbose_audit_${timestamp}.md`);
		this.simpleFile = path.join(this.auditDir, `simple_audit_${timestamp}.md`);
		
		const vHeader = `# Verbose Swarm Audit Trace\nStarted: ${new Date().toLocaleString()}\n\n---\n`;
		const sHeader = `# Simplified Swarm Audit Trace\nStarted: ${new Date().toLocaleString()}\n\n---\n`;
		
		await fs.writeFile(this.verboseFile, vHeader);
		await fs.writeFile(this.simpleFile, sHeader);
	}

	async onTraceStart(trace: Trace) {
		await this.log(`\n## 🚀 TRACE STARTED: ${trace.traceId}\n`, true);
		await this.log(`\n## 🚀 TRACE: ${trace.traceId}\n`, false);
	}

	async onTraceEnd(trace: Trace) {
		await this.log(`\n## 🏁 TRACE ENDED: ${trace.traceId}\n`, true);
		await this.log(`\n## 🏁 TRACE ENDED\n`, false);
		await this.flush();
	}

	async onSpanStart(_span: Span<any>) {}

	async onSpanEnd(span: Span<any>) {
		const data = span.spanData;
		const error = span.error;

		if (error) {
			const errorMsg = `> [!CAUTION]\n> **${data.type.toUpperCase()} ERROR**: ${error.message}\n` + 
				(error.data ? `> \`\`\`json\n> ${JSON.stringify(error.data, null, 2).replace(/\n/g, '\n> ')}\n> \`\`\`\n` : '') + `\n`;
			await this.log(errorMsg, true);
			await this.log(errorMsg, false);
		}
		
		switch (data.type) {
			case 'agent':
				await this.formatAgent(data);
				break;
			case 'generation':
				await this.formatGeneration(data);
				break;
			case 'function':
				await this.formatFunction(data);
				break;
			case 'guardrail':
				await this.formatGuardrail(data);
				break;
			case 'handoff':
				await this.formatHandoff(data);
				break;
		}
	}

	private async formatAgent(data: AgentSpanData) {
		// Verbose: Full agent metadata
		let vLog = `#### 👤 Agent: **${data.name}**\n`;
		if (data.handoffs && data.handoffs.length > 0) {
			vLog += `**Available Handoffs:** ${data.handoffs.map((h: string) => `\`${h}\``).join(', ')}\n`;
		}
		if (data.tools && data.tools.length > 0) {
			vLog += `**Available Tools:** ${data.tools.map((t: string) => `\`${t}\``).join(', ')}\n`;
		}
		if (data.output_type) {
			vLog += `**Output Type:** ${data.output_type}\n`;
		}
		vLog += '\n---\n';
		await this.log(vLog, true);

		// Simple: Just agent name
		await this.log(`👤 Agent: **${data.name}**\n`, false);
	}

	private async formatHandoff(data: HandoffSpanData) {
		// Verbose: Full handoff details
		const msg = `> [!NOTE]\n> **HANDOFF**: From \`${data.from_agent}\` → \`${data.to_agent}\`\n\n`;
		await this.log(msg, true);
		await this.log(`🔄 ${data.from_agent} → ${data.to_agent}\n`, false);
	}

	private async formatGeneration(data: GenerationSpanData) {
		// Verbose: Full generation with model, config, usage
		let vLog = `#### 🧠 LLM Generation\n`;
		vLog += `**Model:** \`${data.model || 'unknown'}\`\n`;
		if (data.model_config) {
			vLog += `**Config:** ${JSON.stringify(data.model_config)}\n`;
		}
		
		if (data.input) {
			vLog += `<details>\n<summary>📥 Input Messages (${data.input.length} items)</summary>\n\n\`\`\`json\n${JSON.stringify(data.input, null, 2)}\n\`\`\`\n</details>\n\n`;
		}

		const output = data.output || [];
		const text = output.map((o: any) => {
			if (o.role === 'assistant') {
				let content = o.content || '';
				if (o.reasoning_content) {
					content = `> [!TIP]\n> **INTERNAL REASONING** (${o.reasoning_content.length} chars):\n> ${o.reasoning_content.replace(/\n/g, '\n> ')}\n\n${content}`;
				}
				return content;
			}
			return '';
		}).join('\n');

		vLog += `**Assistant Response:**\n\n${text}\n\n`;
		
		// Token breakdown
		if (data.usage) {
			const inTok = data.usage.input_tokens ?? 0;
			const outTok = data.usage.output_tokens ?? 0;
			const total = inTok + outTok;
			vLog += `*📊 Tokens: In(${inTok}) + Out(${outTok}) = ${total} total*`;
			if (data.usage.details) {
				vLog += `\n*📋 Usage Details:* \`\`${JSON.stringify(data.usage.details)}\`\n`;
			}
			vLog += '\n';
		}
		vLog += '---\n';
		await this.log(vLog, true);

		// Simple: Just model + tokens summary
		const simpleText = output.find((o: any) => o.role === 'assistant')?.content || '';
		let sLog = '';
		if (data.model) sLog += `[${data.model}] `;
		sLog += simpleText.length > 100 ? simpleText.substring(0, 100) + '...' : simpleText;
		if (data.usage) {
			sLog += ` · In${data.usage.input_tokens ?? 0}·Out${data.usage.output_tokens ?? 0}`;
		}
		sLog += '\n';
		await this.log(sLog, false);
	}

	private async formatFunction(data: FunctionSpanData) {
		// Verbose: Full Args + Result + MCP data
		let vLog = `#### 🛠️ Tool Call: \`${data.name}\`\n`;
		vLog += `**Arguments:**\n\`\`\`json\n${data.input}\n\`\`\`\n`;
		if (data.mcp_data) {
			vLog += `**MCP Data:** \`\`${data.mcp_data}\`\n`;
		}
		// Truncate result for logging (can be huge)
		const resultPreview = data.output.length > 500 ? data.output.substring(0, 500) + '\n... (truncated)' : data.output;
		vLog += `**Result:** \`\`\`\n${resultPreview}\n\`\`\`\n\n`;
		await this.log(vLog, true);

		// Simple: Tool name + result preview
		const resultShort = data.output.length > 50 ? data.output.substring(0, 50) + '...' : data.output;
		await this.log(`🛠️ \`${data.name}\` → ${resultShort}\n`, false);
	}

	private async formatGuardrail(data: GuardrailSpanData) {
		const status = data.triggered ? '⛔ TRIGGERED' : '✅ PASSED';
		const alertType = data.triggered ? 'CAUTION' : 'IMPORTANT';
		
		// Verbose: Full guardrail details
		const vMsg = `> [!${alertType}]\n> **GUARDRAIL CHECK**: \`${data.name}\` -> **${status}**\n\n`;
		await this.log(vMsg, true);
		
		// Simple: Just status
		const sMsg = data.triggered ? `⛔ ${data.name}` : `✅ ${data.name}`;
		await this.log(`${sMsg}\n`, false);
	}

	async shutdown() { await this.flush(); }
	async forceFlush() { await this.flush(); }

	private async log(text: string, verbose: boolean) {
		if (verbose) this.bufferVerbose.push(text);
		else this.bufferSimple.push(text);

		if (this.bufferVerbose.length > 5 || this.bufferSimple.length > 5) {
			await this.flush();
		}
	}

	private async flush() {
		if (this.bufferVerbose.length > 0) {
			await fs.appendFile(this.verboseFile, this.bufferVerbose.join(''));
			this.bufferVerbose = [];
		}
		if (this.bufferSimple.length > 0) {
			await fs.appendFile(this.simpleFile, this.bufferSimple.join(''));
			this.bufferSimple = [];
		}
	}
}
