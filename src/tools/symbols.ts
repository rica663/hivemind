import * as fs from 'node:fs';
import * as path from 'node:path';

export interface SymbolInfo {
	name: string;
	kind:
		| 'function'
		| 'class'
		| 'interface'
		| 'type'
		| 'enum'
		| 'const'
		| 'variable'
		| 'method'
		| 'property';
	exported: boolean;
	signature: string;
	line: number;
}

const MAX_FILE_SIZE_BYTES = 1024 * 1024; // 1MB per file

export function extractTSSymbols(filePath: string, cwd: string): SymbolInfo[] {
	const fullPath = path.resolve(cwd, filePath);
	let content: string;
	try {
		const stats = fs.statSync(fullPath);
		if (stats.size > MAX_FILE_SIZE_BYTES) return [];
		content = fs.readFileSync(fullPath, 'utf-8');
	} catch {
		return [];
	}

	const lines = content.split('\n');
	const symbols: SymbolInfo[] = [];

	for (let i = 0; i < lines.length; i++) {
		const line = lines[i];
		const lineNum = i + 1;

		// Simple regex for exported function
		const fnMatch = line.match(/^export\s+(?:async\s+)?function\s+(\w+)/);
		if (fnMatch) {
			symbols.push({
				name: fnMatch[1],
				kind: 'function',
				exported: true,
				signature: line.trim(),
				line: lineNum,
			});
			continue;
		}

		// Simple regex for exported class
		const classMatch = line.match(/^export\s+class\s+(\w+)/);
		if (classMatch) {
			symbols.push({
				name: classMatch[1],
				kind: 'class',
				exported: true,
				signature: line.trim(),
				line: lineNum,
			});
			continue;
		}
        
        // Simple regex for exported const
		const constMatch = line.match(/^export\s+const\s+(\w+)/);
		if (constMatch) {
			symbols.push({
				name: constMatch[1],
				kind: 'const',
				exported: true,
				signature: line.trim(),
				line: lineNum,
			});
			continue;
		}
	}

	return symbols;
}

export function extractPythonSymbols(filePath: string, cwd: string): SymbolInfo[] {
	const fullPath = path.resolve(cwd, filePath);
	let content: string;
	try {
		const stats = fs.statSync(fullPath);
		if (stats.size > MAX_FILE_SIZE_BYTES) return [];
		content = fs.readFileSync(fullPath, 'utf-8');
	} catch {
		return [];
	}

	const lines = content.split('\n');
	const symbols: SymbolInfo[] = [];

	for (let i = 0; i < lines.length; i++) {
		const line = lines[i];
		if (line.startsWith(' ') || line.startsWith('\t')) continue;

		// Function match
		const fnMatch = line.match(/^def\s+(\w+)/);
		if (fnMatch && !fnMatch[1].startsWith('_')) {
			symbols.push({
				name: fnMatch[1],
				kind: 'function',
				exported: true,
				signature: line.trim(),
				line: i + 1,
			});
		}

		// Class match
		const classMatch = line.match(/^class\s+(\w+)/);
		if (classMatch && !classMatch[1].startsWith('_')) {
			symbols.push({
				name: classMatch[1],
				kind: 'class',
				exported: true,
				signature: line.trim(),
				line: i + 1,
			});
		}
	}

	return symbols;
}
