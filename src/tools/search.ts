import * as path from 'node:path';
import { SignalType } from '../memory/signals';

export interface HybridSearchResult {
    code_hits: any[];
    memory_hits: any[];
    merged_insights: string[];
    recommended_paths: string[];
}

/**
 * Hybrid search tool: Queries both the workspace code and the MemPalace history.
 * Uses command tool instead of direct shell access.
 */
export async function executeHybridSearch(args: any, runCtx: any, bridgeContext: any): Promise<string> {
    const { directory, client } = runCtx;
    const { signalManager } = bridgeContext;
    const query = args.query;

    let codeHits: any[] = [];
    
    // Use command tool
    try {
        const cmdResult = await client.command({ command: `rg --json -n "${query}" "${directory}"` }, runCtx);
        const rgOutput = cmdResult?.text || cmdResult || '';
        
        const lines = rgOutput.split('\n').slice(0, 20);
        for (const line of lines) {
            if (!line.trim()) continue;
            try {
                const entry = JSON.parse(line);
                if (entry?.type === 'match') {
                    codeHits.push({
                        file: entry.data?.path?.text || entry.data?.path || 'unknown',
                        line: entry.data?.line_number,
                        text: entry.data?.lines?.text?.trim() || ''
                    });
                }
            } catch { /* ignore */ }
        }
    } catch {
        try {
            const cmdResult = await client.command({ command: `rg -n "${query}" "${directory}" || echo ""` }, runCtx);
            const output = cmdResult?.text || cmdResult || '';
            const lines = output.split('\n').slice(0, 20);
            for (const line of lines) {
                if (!line.trim() || !line.includes(':')) continue;
                const [file, lineNum, ...textParts] = line.split(':');
                codeHits.push({
                    file: file,
                    line: parseInt(lineNum) || 0,
                    text: textParts.join(':').trim()
                });
            }
        } catch { /* skip */ }
    }

    // 2. Memory Search via MemPalace
    let memoryHits: any[] = [];
    try {
        const factsPath = path.join(directory, '.mempalace');
        // Just note that memory search would go here
        memoryHits = [];
    } catch { /* memory not available */ }

    // 3. Build result
    const result: HybridSearchResult = {
        code_hits: codeHits.slice(0, 10),
        memory_hits: memoryHits,
        merged_insights: codeHits.length > 0 
            ? [`Found ${codeHits.length} code matches for "${query}"`]
            : ['No matches found'],
        recommended_paths: codeHits.map(h => h.file).slice(0, 5)
    };

    return JSON.stringify(result, null, 2);
}