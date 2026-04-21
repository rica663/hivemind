
import { tool } from '@openai/agents';

/**
 * Council 2.0 Synthesis Logic
 * Ports the legacy conflict detection and feedback synthesis into a lean tool.
 */
export function createSynthesisTool() {
	return tool({
		name: 'synthesize_reviews',
		description: 'Consolidate multiple agent reviews into a single feedback document, detecting contradictory instructions.',
		strict: false,
		parameters: ({
			type: 'object',
			properties: {
				reviews: {
					type: 'array',
					items: {
						type: 'object',
						properties: {
							agent: { type: 'string' },
							feedback: { type: 'string' }
						},
						required: ['agent', 'feedback']
					},
					description: 'List of review outputs from various agents.'
				},
				taskId: { type: 'string', description: 'The ID of the task being reviewed.' }
			},
			required: ['reviews', 'taskId']
		} as any),
		execute: async ({ reviews, taskId }: any) => {
			const verdicts = reviews.map((r: any) => ({
				agent: r.agent,
				feedback: r.feedback
			}));

			const conflicts = detectConflicts(verdicts);
			const unifiedFeedback = buildUnifiedFeedback(taskId, verdicts, conflicts);

			return unifiedFeedback;
		}
	});
}

function detectConflicts(verdicts: any[]): string[] {
	const conflicts: string[] = [];
	const locationMap = new Map<string, Array<{ agent: string; detail: string }>>();

	for (const v of verdicts) {
		const lines = v.feedback.split('\n');
		for (const line of lines) {
			const match = line.match(/(?:at\s+|in\s+)?([\w./-]+\.[\w]+(?::\d+)?)/i);
			if (match) {
				const location = match[1].toLowerCase();
				const entries = locationMap.get(location) || [];
				entries.push({ agent: v.agent, detail: line });
				locationMap.set(location, entries);
			}
		}
	}

	for (const [location, entries] of locationMap) {
		if (entries.length < 2) continue;
		
		const adds = entries.filter(e => /\b(add|include|insert)\b/i.test(e.detail));
		const removes = entries.filter(e => /\b(remove|delete|eliminate|drop)\b/i.test(e.detail));

		if (adds.length > 0 && removes.length > 0) {
			conflicts.push(
				`Conflict at ${location}: ${adds.map(e => `${e.agent} says "add"`).join(', ')} vs ${removes.map(e => `${e.agent} says "remove"`).join(', ')}`
			);
		}
	}

	return conflicts;
}

function buildUnifiedFeedback(taskId: string, verdicts: any[], conflicts: string[]): string {
	const header = `## Work Synthesis for Task ${taskId}\n\n`;
	
	let body = "### Consolidated Feedback\n";
	verdicts.forEach(v => {
		body += `#### [Reviewer: ${v.agent}]\n${v.feedback}\n\n`;
	});

	if (conflicts.length > 0) {
		body += "### ⛔ CRITICAL CONFLICTS DETECTED\n";
		body += "_The following reviewers gave contradictory instructions. Resolve these before sending to Coder._\n";
		conflicts.forEach(c => {
			body += `- ${c}\n`;
		});
	}

	return header + body;
}
