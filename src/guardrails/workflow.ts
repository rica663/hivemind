
import { TaskWorkflowState } from '../state/types';

export function checkWorkflowGate(targetAgent: string, currentTaskId: string | null, taskWorkflowStates: Record<string, TaskWorkflowState>): { allowed: boolean; reason?: string } {
	const normalizedTarget = targetAgent.toLowerCase();
	
	if (normalizedTarget.includes('coder') && currentTaskId) {
		const currentState = taskWorkflowStates[currentTaskId];
		
		// MANDATORY REVIEW GATE: If coder already ran and no reviewer has approved/run yet.
		if (currentState === 'coder_run') {
			return {
				allowed: false,
				reason: `REVIEWER_GATE_VIOLATION: Task ${currentTaskId} is currently in "coder_run" state. You cannot handoff to the Coder again without first delegating to a Reviewer to verify the changes.`
			};
		}
	}

	return { allowed: true };
}
