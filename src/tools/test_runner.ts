import { SignalType } from '../memory/signals';

export interface TestRunnerArgs {
    command: string;
    subset?: string;
    taskId: string;
}

/**
 * Test Runner tool: Executes tests and emits REGRESSION_PATTERN signals on failure.
 */
export async function executeTestRunner(args: TestRunnerArgs, runCtx: any, bridgeContext: any): Promise<string> {
    const { client } = runCtx;
    const { signalManager } = bridgeContext;
    const { command, taskId } = args;

    

    try {
        // Use command tool instead of direct shell
        const output = await client.command({ command }, runCtx);
        const outputText = output?.text || output || '';
        
        // Success case
        return JSON.stringify({
            success: true,
            output: outputText.substring(0, 5000) // Truncate long logs
        });
    } catch (err: any) {
        const errorOutput = err.message || String(err);
        
        // High-threshold signaling: detect failure patterns
        // For now, any failure in a task context is a candidate regression pattern
        await signalManager.emit({
            type: SignalType.REGRESSION_PATTERN,
            confidence: 0.7,
            novelty: 0.5,
            taskId,
            source: 'test_runner',
            context: { 
                command, 
                error: errorOutput.substring(0, 1000),
                type: detectErrorCategory(errorOutput)
            },
            summary: `Test failure in task ${taskId}: ${detectErrorCategory(errorOutput)}`
        });

        return JSON.stringify({
            success: false,
            error: errorOutput.substring(0, 5000),
            signal_emitted: true
        });
    }
}

function detectErrorCategory(output: string): string {
    if (output.includes('Timeout') || output.includes('timeout')) return 'TIMEOUT';
    if (output.includes('ReferenceError') || output.includes('is not defined')) return 'REFERENCE_ERROR';
    if (output.includes('AssertionError') || output.includes('expected')) return 'ASSERTION_FAILURE';
    if (output.includes('ENOENT') || output.includes('no such file')) return 'FILE_SYSTEM_ERROR';
    return 'UNKNOWN_FAILURE';
}
