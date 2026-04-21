
import { InvocationWindow } from '../state/types';

export function isDestructiveCommand(command: string): { destructive: boolean; reason?: string } {
	const destructivePatterns = [
		{ regex: /rm\s+-rf\s+\//, reason: "Root deletion blocked" },
		{ regex: /git\s+push\s+.*--force/, reason: "Force push blocked" },
		{ regex: /git\s+reset\s+--hard/, reason: "Hard reset blocked" },
		{ regex: /:\(\)\{.*\|.*:\};:/, reason: "Fork bomb blocked" }
	];

	for (const pattern of destructivePatterns) {
		if (pattern.regex.test(command)) {
			return { destructive: true, reason: pattern.reason };
		}
	}

	return { destructive: false };
}

export function checkLoop(window: InvocationWindow, tool: string, argsHash: string): boolean {
	const threshold = 5;
	const matches = window.recentToolCalls.filter(c => c.tool === tool && c.argsHash === argsHash);
	return matches.length >= threshold;
}

export function shouldSelfCorrect(window: InvocationWindow, tool: string): boolean {
	// If 2 consecutive errors in lint/build, trigger self-correction
	const gateTools = ['lint', 'build', 'syntax_check'];
	const isGateTool = gateTools.some(gt => tool.includes(gt));
	
	return isGateTool && window.consecutiveErrors >= 2;
}
