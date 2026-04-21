import { SignalType } from '../memory/signals';

export interface StatusArgs {
    status: 'in_progress' | 'completed' | 'tests_failed' | 'awaiting_reassessment' | 'rolled_back' | 'promotion_blocked';
    reason?: string;
    taskId: string;
}

/**
 * Status tool: Manages task state transitions and selectively emits high-value signals.
 */
export async function executeUpdateStatus(args: StatusArgs, ctx: any, bridgeContext: any): Promise<string> {
    const { stateManager, signalManager } = bridgeContext;
    const { status, reason, taskId } = args;
    const sessionId = bridgeContext.sessionId || 'default-session';

    console.log(`[status] Transitioning task ${taskId} to ${status}. Reason: ${reason || 'Not provided'}`);

    // Update the task state
    const workflowState = await stateManager.updateStatus(sessionId, taskId, status, reason);

    // Selective High-Value Signaling
    if (status === 'tests_failed') {
        await signalManager.emit({
            type: SignalType.REGRESSION_PATTERN,
            confidence: 0.8,
            novelty: 0.4,
            taskId,
            source: 'status_monitor',
            context: { status, reason, failure_type: 'test_regression' },
            summary: `Task ${taskId} failed tests: ${reason}`
        });
    } else if (status === 'rolled_back') {
        await signalManager.emit({
            type: SignalType.INCIDENT_PATTERN,
            confidence: 0.9,
            novelty: 0.6,
            taskId,
            source: 'status_monitor',
            context: { status, reason },
            summary: `Task ${taskId} was ROLLED BACK. Critical execution learning candidate.`
        });
    } else if (status === 'promotion_blocked') {
        await signalManager.emit({
            type: SignalType.DECISION_CANDIDATE,
            confidence: 0.7,
            novelty: 0.3,
            taskId,
            source: 'status_monitor',
            context: { status, reason },
            summary: `Promotion BLOCKED for task ${taskId}: ${reason}`
        });
    }

    return JSON.stringify({
        success: true,
        taskId,
        workflow_state: workflowState,
        new_status: status,
        signal_emitted: ['tests_failed', 'rolled_back', 'promotion_blocked'].includes(status)
    });
}
