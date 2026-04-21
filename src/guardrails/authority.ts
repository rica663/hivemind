import * as path from 'node:path';

export function isSourceCodePath(filePath: string): boolean {
	const ext = path.extname(filePath).toLowerCase();
	const sourceExtensions = ['.ts', '.js', '.tsx', '.jsx', '.py', '.go', '.java', '.c', '.cpp', '.h'];
	
	// Paths that are ALWAYS considered metadata (protected unless authorized)
	const metaPaths = ['README.md', 'package.json', 'tsconfig.json', '.mempalace', '.swarm'];
	
	if (metaPaths.some(p => filePath.includes(p))) {
		return false;
	}

	return sourceExtensions.includes(ext);
}

export function checkToolAuthority(agentName: string, toolName: string, args: any): { allowed: boolean; reason?: string } {
	const name = agentName.toLowerCase();
	const isWriteTool = ['edit_file', 'write_file', 'patch'].includes(toolName);
	const filePath = args.path || args.filePath || args.file;

	// 1. ARCHITECT / SME / EXPLORER lock: 
	// These agents should NEVER edit code directly. They work on specs, plans, and discovery.
	const mustBeLocked = name.includes('architect') || name.includes('sme') || name.includes('explorer');
	
	if (mustBeLocked && isWriteTool && typeof filePath === 'string' && isSourceCodePath(filePath)) {
		return {
			allowed: false,
			reason: `GOVERNANCE_LOCK: Agent "${agentName}" is forbidden from editing source code file "${filePath}" directly. Delegate this to the Coder.`
		};
	}

	// 2. CODER / ASSURANCE / OPS allow:
	// These agents are explicitly authorized to mutate the workspace.
	const canEditCode = name.includes('coder') || name.includes('assurance') || name.includes('ops');
	if (canEditCode) {
		return { allowed: true };
	}

	return { allowed: true };
}
