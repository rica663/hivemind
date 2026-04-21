
export type TaskWorkflowState =
	| 'idle'
	| 'coder_run'
	| 'reviewer_run'
	| 'approved'
	| 'awaiting_reassessment'
	| 'blocked_pending_decision'
	| 'complete';

export interface InvocationWindow {
	id: number;
	agentName: string;
	startedAtMs: number;
	toolCalls: number;
	consecutiveErrors: number;
	lastSuccessTimeMs: number;
	hardLimitHit: boolean;
	recentToolCalls: Array<{
		tool: string;
		argsHash: string;
		timestamp: number;
	}>;
}

export interface AgentSessionState {
	agentName: string;
	lastToolCallTime: number;
	
	// Workflow
	currentTaskId: string | null;
	taskWorkflowStates: Record<string, TaskWorkflowState>;
	
	// Authority
	declaredCoderScope: string[] | null;
	
	// Budgets
	activeInvocationId: number;
	windows: Record<string, InvocationWindow>;
	
	// Self-Correction & Escalation
	coderRevisions: number;
	failureCount: number;
	lastGateFailure: { tool: string; taskId: string; timestamp: number } | null;
}

export interface GuardrailsState {
	sessions: Record<string, AgentSessionState>;
	orchestrationMode?: string;
}
