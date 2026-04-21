import { Agent, Tool } from '@openai/agents';
import * as fs from 'node:fs';
import * as path from 'node:path';
import * as os from 'node:os';

export let WORKSPACE_DIR = '';

export function setWorkspaceDir(dir: string) {
  WORKSPACE_DIR = dir;
}

export let OPENCODE_CLIENT: any = null;

export function setOpenCodeClient(client: any) {
  OPENCODE_CLIENT = client;
}

function loadApiKey(): { key: string; source: 'env' | 'dotenv' | 'opencode-auth' | 'none' } {
  // First check environment variable
  const envKey = process.env.OPENAI_API_KEY?.trim();
  if (envKey) return { key: envKey, source: 'env' };

  // OpenCode auth file fallback (no OpenAI key required when running through OpenCode Go)
  const home = os.homedir();
  const authPath = path.join(home, '.local', 'share', 'opencode', 'auth.json');
  try {
    if (fs.existsSync(authPath)) {
      const raw = fs.readFileSync(authPath, 'utf-8');
      const parsed = JSON.parse(raw);
      const openCodeGoKey = parsed?.['opencode-go']?.key;
      if (typeof openCodeGoKey === 'string' && openCodeGoKey.trim()) {
        return { key: openCodeGoKey.trim(), source: 'opencode-auth' };
      }
    }
  } catch { /* skip */ }

  // Try .env files in multiple locations only after OpenCode auth fallback
  const dirsToCheck = [
    WORKSPACE_DIR,
    process.cwd(),
    'E:\\dev\\swarm\\master-plugin'
  ];

  for (const dir of dirsToCheck) {
    if (!dir || !fs.existsSync(dir)) continue;
    try {
      const envPath = path.join(dir, '.env');
      if (!fs.existsSync(envPath)) continue;
      const content = fs.readFileSync(envPath, 'utf-8');
      const match = content.match(/OPENAI_API_KEY=(.+)/);
      const fromDotEnv = match?.[1]?.trim();
      if (fromDotEnv) return { key: fromDotEnv, source: 'dotenv' };
    } catch { /* skip */ }
  }

  return { key: '', source: 'none' };
}
import { OpenAIChatCompletionsModel, OpenAIResponsesModel } from '@openai/agents-openai';
import { Model, ModelRequest, ModelResponse, ResponseStreamEvent, getCurrentSpan } from '@openai/agents-core';
import OpenAI from 'openai';
import { SkillLoader } from '../skills/loader';
import { MODEL_CONFIGS } from '../config/models';

/**
 * A wrapper model that captures token usage and populates the current tracing span.
 */
class UsageAwareModel implements Model {
	constructor(private inner: Model) {}

	getRetryAdvice(args: any) {
		return this.inner.getRetryAdvice ? this.inner.getRetryAdvice(args) : undefined;
	}

	async getResponse(request: ModelRequest): Promise<ModelResponse> {
		const response = await this.inner.getResponse(request);
		const span = getCurrentSpan();
		if (span && span.spanData.type === 'generation' && response.usage) {
			span.spanData.usage = {
				input_tokens: (response.usage as any).inputTokens,
				output_tokens: (response.usage as any).outputTokens,
				input_tokens_details: (response.usage as any).inputTokensDetails,
				output_tokens_details: (response.usage as any).outputTokensDetails
			};
		}
		return response;
	}

	async *getStreamedResponse(request: ModelRequest): AsyncIterable<ResponseStreamEvent> {
		for await (const event of this.inner.getStreamedResponse(request)) {
			if (event.type === 'response_done') {
				const span = getCurrentSpan();
				if (span && span.spanData.type === 'generation' && event.response.usage) {
					span.spanData.usage = {
						input_tokens: event.response.usage.inputTokens,
						output_tokens: event.response.usage.outputTokens,
						input_tokens_details: event.response.usage.inputTokensDetails,
						output_tokens_details: event.response.usage.outputTokensDetails
					};
				}
			}
			yield event;
		}
	}
}

export interface AgentConfig {
	name: string;
	instructions: string;
	model?: string;
	skills?: string[];
	handoffs?: any[];
	tools?: Tool[];
}

export class AgentFactory {
	private static client: OpenAI | null = null;
	private static clientSource: 'unknown' | 'opencode-client' | 'opencode-auth' | 'openai' = 'unknown';

	private static getClient(): OpenAI {
		if (this.client) return this.client;
		
		// If OpenCode client is available, use it for API calls
		const directClient = OPENCODE_CLIENT as any;
		if (directClient?.chat?.completions || directClient?.responses) {
			this.clientSource = 'opencode-client';
			return directClient as OpenAI;
		}
		if (directClient?.client?.chat?.completions || directClient?.client?.responses) {
			this.clientSource = 'opencode-client';
			return directClient.client as OpenAI;
		}
		
		// Fallback: create our own client with API key
		const loaded = loadApiKey();
		if (!loaded.key) {
			throw new Error('No API key found. Provide OpenCode auth (opencode-go) or OPENAI_API_KEY.');
		}
		const clientOptions: ConstructorParameters<typeof OpenAI>[0] = { apiKey: loaded.key };
		if (process.env.OPENAI_BASE_URL) {
			clientOptions.baseURL = process.env.OPENAI_BASE_URL;
		} else if (loaded.source === 'opencode-auth') {
			clientOptions.baseURL = 'https://opencode.ai/zen/go/v1';
		}
		this.client = new OpenAI(clientOptions);
		this.clientSource = loaded.source === 'opencode-auth' ? 'opencode-auth' : 'openai';
		return this.client;
	}

	/**
	 * Creates an agent with dynamic instructions augmented by skills.
	 */
	static async create(config: AgentConfig): Promise<Agent> {
		const augmentedInstructions = await SkillLoader.augment(
			config.instructions,
			config.skills || []
		);

		let modelName = config.model || MODEL_CONFIGS.architect.model || 'minimax-m2.5';
		const baseUrl = process.env.OPENAI_BASE_URL || '';
		const isOpenCodeGateway = baseUrl.includes('opencode.ai');
		
		// If we are on plain OpenAI and config points to opencode-* aliases, switch to a safe OpenAI default.
		if (!isOpenCodeGateway && (modelName.startsWith('opencode-go/') || modelName.startsWith('opencode/'))) {
			modelName = process.env.MASTER_FALLBACK_OPENAI_MODEL || 'gpt-4.1-mini';
		} else if (!isOpenCodeGateway) {
			if (modelName.startsWith('opencode-go/')) {
				modelName = modelName.replace('opencode-go/', '');
			} else if (modelName.startsWith('opencode/')) {
				modelName = modelName.replace('opencode/', '');
			}
		}

			const client = this.getClient() as any;
			const inferredBaseUrl = (
				process.env.OPENAI_BASE_URL
				|| (client as any)?.baseURL?.toString?.()
				|| (client as any)?.baseURL
				|| ''
			).toString();
			const forceResponses = process.env.MASTER_USE_RESPONSES === '1';
			const isOpenCodeRoute = inferredBaseUrl.includes('opencode.ai')
				|| this.clientSource === 'opencode-client'
				|| this.clientSource === 'opencode-auth';
			// OpenCode Go is most stable with chat-completions transport in current plugin runtime.
			const canUseResponses = client?.responses && (forceResponses || !isOpenCodeRoute);
		const baseModel = canUseResponses
			? new OpenAIResponsesModel(client, modelName)
			: new OpenAIChatCompletionsModel(client, modelName);
		const model = new UsageAwareModel(baseModel);

		return new Agent({
			name: config.name,
			instructions: augmentedInstructions,
			model: model as any,
			handoffs: config.handoffs,
			tools: config.tools,
		});
	}
}
