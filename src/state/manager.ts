
import * as fs from 'node:fs/promises';
import * as path from 'node:path';
import { MEMORY_PALACE_DIR } from '../config/constants';
import type { AgentSessionState, GuardrailsState, InvocationWindow, TaskWorkflowState } from './types';

const STATE_FILE = path.join(MEMORY_PALACE_DIR, 'guardrails_state.json');

export class TaskStateManager {
	private state: GuardrailsState = { sessions: {} };

	private constructor() {}

	static async load(): Promise<TaskStateManager> {
		const manager = new TaskStateManager();
		try {
			const content = await fs.readFile(STATE_FILE, 'utf-8');
			manager.state = JSON.parse(content);
			
			// Ensure we have a default mode if missing in existing state
			if (!manager.state.orchestrationMode) {
				manager.state.orchestrationMode = 'balanced';
			}
		} catch {
			// Initialize empty state if file doesn't exist
			manager.state = {
				sessions: {},
				orchestrationMode: 'balanced'
			};
		}
		return manager;
	}

	getMode(): string {
		return this.state.orchestrationMode || 'balanced';
	}

	async setMode(mode: string): Promise<void> {
		this.state.orchestrationMode = mode;
		await this.save();
	}

	async save(): Promise<void> {
		await fs.mkdir(path.dirname(STATE_FILE), { recursive: true });
		await fs.writeFile(STATE_FILE, JSON.stringify(this.state, null, 2));
	}

	getOrCreateSession(sessionId: string, agentName: string): AgentSessionState {
		if (!this.state.sessions[sessionId]) {
			this.state.sessions[sessionId] = {
				agentName,
				lastToolCallTime: Date.now(),
				currentTaskId: null,
				taskWorkflowStates: {},
				declaredCoderScope: null,
				activeInvocationId: 0,
				windows: {},
				coderRevisions: 0,
				failureCount: 0,
				lastGateFailure: null,
			};
		}
		const session = this.state.sessions[sessionId];
		session.agentName = agentName;
		session.lastToolCallTime = Date.now();
		return session;
	}

	beginInvocation(sessionId: string, agentName: string): InvocationWindow | null {
		// Architect has no windows/limits
		if (agentName.toLowerCase().includes('architect')) {
			return null;
		}

		const session = this.getOrCreateSession(sessionId, agentName);
		session.activeInvocationId++;
		
		const window: InvocationWindow = {
			id: session.activeInvocationId,
			agentName,
			startedAtMs: Date.now(),
			toolCalls: 0,
			consecutiveErrors: 0,
			lastSuccessTimeMs: Date.now(),
			hardLimitHit: false,
			recentToolCalls: [],
		};

		const key = `${agentName}:${window.id}`;
		session.windows[key] = window;
		return window;
	}

	getActiveWindow(sessionId: string, agentName: string): InvocationWindow | null {
		const session = this.state.sessions[sessionId];
		if (!session) return null;
		const key = `${agentName}:${session.activeInvocationId}`;
		return session.windows[key] || null;
	}

	advanceTaskState(sessionId: string, taskId: string, newState: TaskWorkflowState) {
		const session = this.state.sessions[sessionId];
		if (!session) return;
		session.taskWorkflowStates[taskId] = newState;
		session.currentTaskId = taskId;
		
		// Reset failure counter on approval or completion
		if (newState === 'approved' || newState === 'complete') {
			session.failureCount = 0;
		}
	}

	async updateStatus(
		sessionId: string,
		taskId: string,
		status: 'in_progress' | 'completed' | 'tests_failed' | 'awaiting_reassessment' | 'rolled_back' | 'promotion_blocked',
		_reason?: string,
	): Promise<TaskWorkflowState> {
		const session = this.getOrCreateSession(sessionId, 'Manager');
		session.currentTaskId = taskId;

		const mappedState: TaskWorkflowState = (() => {
			switch (status) {
				case 'in_progress':
					return 'coder_run';
				case 'completed':
					return 'complete';
				case 'awaiting_reassessment':
					return 'awaiting_reassessment';
				case 'tests_failed':
					return 'reviewer_run';
				case 'rolled_back':
				case 'promotion_blocked':
					return 'blocked_pending_decision';
				default:
					return 'idle';
			}
		})();

		session.taskWorkflowStates[taskId] = mappedState;
		if (mappedState === 'complete') {
			session.failureCount = 0;
		}
		await this.save();
		return mappedState;
	}

	async handleTaskFailure(sessionId: string, taskId: string): Promise<string> {
		const session = this.state.sessions[sessionId];
		if (!session) return 'IDLE';

		session.failureCount = (session.failureCount || 0) + 1;
		
		if (session.failureCount >= 3) {
			session.taskWorkflowStates[taskId] = 'blocked_pending_decision';
			await this.save();
			return 'BLOCKED_PENDING_DECISION';
		}
		
		if (session.failureCount >= 2) {
			session.taskWorkflowStates[taskId] = 'awaiting_reassessment';
			await this.save();
			return 'AWAITING_REASSESSMENT';
		}

		await this.save();
		return 'RETRY_ALLOWED';
	}
}

export const taskStateManagerPromise = TaskStateManager.load();
