import { SignalType } from '../memory/signals';
import fs from 'node:fs';

export interface LintArgs {
    files: string[];
    taskId: string;
}

/**
 * Lint tool: Checks for pre-seeded high-value anti-patterns and emits signals.
 */
export async function executeLint(args: LintArgs, ctx: any, bridgeContext: any): Promise<string> {
    const { taskId, files } = args;
    const { signalManager } = bridgeContext;

    console.log(`[lint] Scanning ${files.length} files for anti-patterns in task ${taskId}`);

    const findings: any[] = [];

    for (const file of files) {
        if (!fs.existsSync(file)) continue;
        const content = fs.readFileSync(file, 'utf-8');

        // Pattern 1: Idempotency / Mutation before validation
        if (content.includes('.save(') && !content.includes('if (') && !content.includes('validate')) {
            findings.push({
                file,
                pattern: 'idempotency_risk',
                description: 'Potential mutation without validation or idempotency check detected.'
            });
        }

        // Pattern 2: Config exposure
        if (content.includes('process.env.') && !file.includes('config/')) {
            findings.push({
                file,
                pattern: 'config_exposure',
                description: 'Direct process.env access outside of the config layer.'
            });
        }
    }

    // Emit signals for high-novelty anti-patterns
    for (const finding of findings) {
        await signalManager.emit({
            type: SignalType.ERROR_PATTERN,
            confidence: 0.6,
            novelty: 0.8,
            taskId,
            source: 'lint_detector',
            context: finding,
            summary: `Lint Anti-pattern detected: ${finding.pattern} in ${finding.file}`
        });
    }

    return JSON.stringify({
        success: true,
        findings_count: findings.length,
        signal_emitted: findings.length > 0
    });
}
