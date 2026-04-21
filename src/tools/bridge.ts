import { tool, Tool } from '@openai/agents';
import { TaskStateManager } from '../state/manager';
import { createSynthesisTool } from './synthesis';
import { SignalManager } from '../memory/signals';
import { executeHybridSearch } from './search';
import { executeRepoMap } from './repo_map';
import { executeUpdateStatus } from './status';
import { executeKnowledgeQuery } from './knowledge_query';
import { executeTestRunner } from './test_runner';
import { executeLint } from './lint';
import { executeInit } from './init';
import { executeMemPalace } from './mempalace';
import { OrchestrationMode } from '../config/orchestration';
import type { PluginInput } from '@opencode-ai/plugin';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { checkToolAuthority } from '../guardrails/authority';
import { checkWorkflowGate } from '../guardrails/workflow';
import { checkLoop, isDestructiveCommand } from '../guardrails/operational';

export interface BridgeContext {
	sessionId: string;
	agentName: string;
	stateManager: TaskStateManager;
	signalManager: SignalManager;
	mode: OrchestrationMode;
	directory: string;
}

const CODE_MUTATION_TOOLS = new Set([
	'create_folder',
	'create_file',
	'edit_file',
	'move_file',
	'install_dependency',
]);

function stableHash(input: unknown): string {
	return crypto.createHash('sha1').update(JSON.stringify(input ?? {})).digest('hex');
}

export function bridgedTool(context: BridgeContext, options: any): Tool {
	const originalExecute = options.execute;
	
	const wrappedExecute = async (args: any, runContext: any) => {
		const session = context.stateManager.getOrCreateSession(context.sessionId, context.agentName);
		const taskId = args?.taskId || session.currentTaskId;
		const activeWindow = context.stateManager.getActiveWindow(context.sessionId, context.agentName)
			|| context.stateManager.beginInvocation(context.sessionId, context.agentName);

		if (activeWindow) {
			const argsHash = stableHash(args);
			if (checkLoop(activeWindow, options.name, argsHash)) {
				throw new Error(`LOOP_GUARD: repeated call pattern blocked for tool "${options.name}"`);
			}
			activeWindow.toolCalls += 1;
			activeWindow.recentToolCalls.push({
				tool: options.name,
				argsHash,
				timestamp: Date.now(),
			});
			activeWindow.recentToolCalls = activeWindow.recentToolCalls.slice(-20);
		}

		const authority = checkToolAuthority(context.agentName, options.name, args || {});
		if (!authority.allowed) {
			throw new Error(authority.reason || `AUTHORITY_GUARD blocked "${options.name}"`);
		}

		if (taskId && CODE_MUTATION_TOOLS.has(options.name)) {
			const workflow = checkWorkflowGate('coder', taskId, session.taskWorkflowStates);
			if (!workflow.allowed) {
				throw new Error(workflow.reason || `WORKFLOW_GUARD blocked "${options.name}"`);
			}
		}

		if (options.name === 'command' && typeof args?.command === 'string') {
			const destructive = isDestructiveCommand(args.command);
			if (destructive.destructive) {
				throw new Error(`OPERATIONAL_GUARD: ${destructive.reason}`);
			}
		}

		try {
			const result = await originalExecute(args, runContext);
			if (activeWindow) {
				activeWindow.lastSuccessTimeMs = Date.now();
				activeWindow.consecutiveErrors = 0;
			}
			if (taskId && CODE_MUTATION_TOOLS.has(options.name)) {
				context.stateManager.advanceTaskState(context.sessionId, taskId, 'coder_run');
			}
			await context.stateManager.save();
			return result;
		} catch (e: any) {
			if (activeWindow) {
				activeWindow.consecutiveErrors += 1;
			}
			if (taskId) {
				await context.stateManager.handleTaskFailure(context.sessionId, taskId);
			}
			await context.stateManager.save();
			console.error(`[bridge] ERROR ${options.name}: ${e.message}`);
			throw e;
		}
	};

	return tool({ ...options, execute: wrappedExecute });
}

export function createToolBridge(ctx: PluginInput, bridgeContext: BridgeContext): Tool[] {
	const client = ctx.client as any;
	const directory = ctx.directory;
	const shellRunner = (ctx as any).$;
	const execFileAsync = promisify(execFile);

	const normalizeCommandForPowerShell = (raw: string): string => {
		const command = raw.trim();
		if (/^ls\s+-la(\s+.+)?$/i.test(command)) {
			const match = command.match(/^ls\s+-la(?:\s+(.+))?$/i);
			const target = match?.[1]?.trim() || '.';
			return `Get-ChildItem -Force ${target}`;
		}
		return raw;
	};

	const runCommand = async (rawCommand: string): Promise<string> => {
		const normalizedCommand = normalizeCommandForPowerShell(rawCommand);
		const clientCommand = client?.command;

		if (typeof clientCommand === 'function') {
			const result = await clientCommand(normalizedCommand);
			return result?.text?.() || result?.text || String(result ?? '');
		}

		if (typeof shellRunner === 'function') {
			try {
				const result = await shellRunner(normalizedCommand);
				if (result?.text && typeof result.text === 'function') {
					return await result.text();
				}
				return result?.text || String(result ?? '');
			} catch {
				// Fall through to local shell execution for non-tagged template runners.
			}
		}
		const shell = process.platform === 'win32' ? 'powershell' : 'bash';
		const shellArgs = process.platform === 'win32'
			? ['-NoProfile', '-Command', normalizedCommand]
			: ['-lc', normalizedCommand];
		const { stdout, stderr } = await execFileAsync(shell, shellArgs, { cwd: directory });
		return `${stdout || ''}${stderr || ''}`.trim();
	};

	const tools: Tool[] = [
		bridgedTool(bridgeContext, {
			name: 'read_file',
			description: 'Read file contents',
			parameters: { type: 'object', properties: { path: { type: 'string' } }, required: ['path'] },
			execute: async ({ path: filePath }: any) => {
				const fullPath = path.join(directory, filePath);
				return fs.promises.readFile(fullPath, 'utf-8');
			}
		}),
		bridgedTool(bridgeContext, {
			name: 'edit_file',
			description: 'Edit a file',
			parameters: { type: 'object', properties: { path: { type: 'string' }, content: { type: 'string' } }, required: ['path', 'content'] },
			execute: async ({ path: filePath, content }: any) => {
				const fullPath = path.join(directory, filePath);
				await fs.promises.writeFile(fullPath, content, 'utf-8');
				return `File ${filePath} updated`;
			}
		}),
		bridgedTool(bridgeContext, {
			name: 'command',
			description: 'Run shell command',
			parameters: { type: 'object', properties: { command: { type: 'string' } }, required: ['command'] },
			execute: async ({ command }: any) => {
				return runCommand(command);
			}
		}),
		bridgedTool(bridgeContext, {
			name: 'search',
			description: 'Search',
			parameters: { type: 'object', properties: { query: { type: 'string' } }, required: ['query'] },
			execute: async (args: any, runCtx: any) => executeHybridSearch(
				args,
				{ ...(runCtx || {}), client: { command: runCommand }, directory },
				bridgeContext,
			)
		}),
		bridgedTool(bridgeContext, {
			name: 'repo_map',
			description: 'Map repo',
			parameters: { type: 'object', properties: { action: { type: 'string' }, file: { type: 'string' } }, required: ['action'] },
			execute: async (args: any, runCtx: any) => executeRepoMap(args, { ...(runCtx || {}), directory }, bridgeContext)
		}),
		bridgedTool(bridgeContext, {
			name: 'knowledge_query',
			description: 'Query knowledge',
			parameters: { type: 'object', properties: { query: { type: 'string' } }, required: ['query'] },
			execute: async (args: any, runCtx: any) => executeKnowledgeQuery(args, runCtx, bridgeContext)
		}),
		bridgedTool(bridgeContext, {
			name: 'update_status',
			description: 'Update status',
			parameters: { type: 'object', properties: { status: { type: 'string' }, taskId: { type: 'string' } }, required: ['status', 'taskId'] },
			execute: async (args: any, runCtx: any) => executeUpdateStatus(args, runCtx, bridgeContext)
		}),
		bridgedTool(bridgeContext, {
			name: 'test_runner',
			description: 'Run tests',
			parameters: { type: 'object', properties: { command: { type: 'string' }, taskId: { type: 'string' } }, required: ['command', 'taskId'] },
			execute: async (args: any, runCtx: any) => executeTestRunner(args, runCtx, bridgeContext)
		}),
		bridgedTool(bridgeContext, {
			name: 'lint',
			description: 'Lint files',
			parameters: { type: 'object', properties: { files: { type: 'array', items: { type: 'string' } }, taskId: { type: 'string' } }, required: ['files', 'taskId'] },
			execute: async (args: any, runCtx: any) => executeLint(args, runCtx, bridgeContext)
		}),
		bridgedTool(bridgeContext, {
			name: 'init',
			description: 'Initialize repo',
			parameters: { type: 'object', properties: {} },
			execute: async (args: any) => executeInit(args, bridgeContext)
		}),
		bridgedTool(bridgeContext, {
			name: 'mempalace',
			description: 'MemPalace tool',
			parameters: { type: 'object', properties: { command: { type: 'string' } }, required: ['command'] },
			execute: async (args: any) => executeMemPalace(args, bridgeContext)
		}),
		createSynthesisTool(),
		bridgedTool(bridgeContext, {
			name: 'create_folder',
			description: 'Create directory',
			parameters: { type: 'object', properties: { path: { type: 'string' } }, required: ['path'] },
			execute: async ({ path: dirPath }: any) => {
				const fullPath = path.join(directory, dirPath);
				if (!fs.existsSync(fullPath)) {
					fs.mkdirSync(fullPath, { recursive: true });
					return `Directory ${dirPath} created`;
				}
				return `Directory ${dirPath} exists`;
			}
		}),
		bridgedTool(bridgeContext, {
			name: 'create_file',
			description: 'Create file',
			parameters: { type: 'object', properties: { path: { type: 'string' }, content: { type: 'string' } }, required: ['path', 'content'] },
			execute: async ({ path: filePath, content }: any) => {
				const fullPath = path.join(directory, filePath);
				const dir = path.dirname(fullPath);
				if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
				await fs.promises.writeFile(fullPath, content, 'utf-8');
				return `File ${filePath} created`;
			}
		}),
		bridgedTool(bridgeContext, {
			name: 'move_file',
			description: 'Move file',
			parameters: { type: 'object', properties: { from: { type: 'string' }, to: { type: 'string' } }, required: ['from', 'to'] },
			execute: async ({ from, to }: any) => {
				const src = path.join(directory, from);
				const dst = path.join(directory, to);
				if (!fs.existsSync(src)) return `Source ${from} not found`;
				const dstDir = path.dirname(dst);
				if (!fs.existsSync(dstDir)) fs.mkdirSync(dstDir, { recursive: true });
				fs.renameSync(src, dst);
				return `Moved ${from} to ${to}`;
			}
		}),
		bridgedTool(bridgeContext, {
			name: 'list_directory',
			description: 'List directory',
			parameters: { type: 'object', properties: { path: { type: 'string' } } },
			execute: async ({ path: dirPath }: any) => {
				const fullPath = path.join(directory, dirPath || '.');
				if (!fs.existsSync(fullPath)) return `Directory not found`;
				if (!fs.statSync(fullPath).isDirectory()) return `${dirPath || '.'} is not a directory`;
				const items = fs.readdirSync(fullPath, { withFileTypes: true });
				return items.map(i => i.isDirectory() ? `${i.name}/` : i.name).join('\n');
			}
		}),
		bridgedTool(bridgeContext, {
			name: 'find_files',
			description: 'Find files',
			parameters: { type: 'object', properties: { pattern: { type: 'string' } }, required: ['pattern'] },
			execute: async ({ pattern }: any) => {
				const results: string[] = [];
				function search(dir: string, depth: number) {
					if (depth > 5) return;
					const items = fs.readdirSync(dir, { withFileTypes: true });
					for (const item of items) {
						const full = path.join(dir, item.name);
						if (item.name.includes(pattern)) results.push(full);
						if (item.isDirectory() && !item.name.startsWith('.')) search(full, depth + 1);
					}
				}
				search(directory, 0);
				return results.length ? results.join('\n') : 'No files found';
			}
		}),
		bridgedTool(bridgeContext, {
			name: 'install_dependency',
			description: 'Install npm package',
			parameters: { type: 'object', properties: { name: { type: 'string' } }, required: ['name'] },
			execute: async ({ name }: any) => {
				return runCommand(`npm install ${name}`);
			}
		})
	];

	return tools;
}
