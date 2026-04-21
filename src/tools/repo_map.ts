import * as path from 'node:path';
import fs from 'node:fs';
import {
	buildAndSaveGraph,
	getBlastRadius,
	getDependencies,
	getImporters,
	getKeyFiles,
	getLocalizationContext,
	getSymbolConsumers,
	isGraphFresh,
	loadGraph,
	normalizeGraphPath,
	type RepoGraph,
} from '../graph';
import { CACHE_DIR } from '../config/constants';
import { SignalType } from '../memory/signals';

/**
 * repo_map tool ported to Master-Plugin with high-threshold signaling.
 */

interface RepoMapArgs {
	action: 'build' | 'importers' | 'dependencies' | 'blast_radius' | 'localization' | 'key_files';
	file?: string;
	files?: string[];
	symbol?: string;
	top_n?: number;
	max_depth?: number;
}

export async function executeRepoMap(args: RepoMapArgs, ctx: any, bridgeContext: any): Promise<string> {
    const directory = ctx?.directory ?? bridgeContext?.directory;
    if (!directory) {
        return JSON.stringify({ success: false, error: 'Workspace directory unavailable for repo_map.' });
    }
    const { signalManager, agentName } = bridgeContext;
    const action = args.action;

    // Use .swarm/cache for the graph
    const graphPath = path.join(directory, CACHE_DIR);
    if (!fs.existsSync(graphPath)) {
        fs.mkdirSync(graphPath, { recursive: true });
    }

    if (action === 'build') {
        const graph = await buildAndSaveGraph(directory);
        
        // High-threshold signaling: check for "shared choke points" or "critical hubs"
        const keyFiles = getKeyFiles(graph, 5);
        for (const file of keyFiles) {
            const importers = getImporters(graph, file.path);
            if (importers.length > 10) {
                await signalManager.emit({
                    type: SignalType.ARCHITECTURE_FACT,
                    confidence: 0.9,
                    novelty: 0.5,
                    taskId: 'system', // System-level discovery
                    source: 'repo_map',
                    context: {
                        file: file.path,
                        importersCount: importers.length,
                        reason: 'High fan-in detected (shared choke point)'
                    },
                    summary: `Architecture: ${file.path} is a critical shared choke point (imported by ${importers.length} modules).`
                });
            }
        }

        return JSON.stringify({ success: true, action, path: path.join(CACHE_DIR, 'repo-graph.json') });
    }

    const graph = loadGraph(directory);
    if (!graph) {
        return JSON.stringify({ success: false, error: 'Graph not found. Run build first.' });
    }

    let result: any;
    switch (action) {
        case 'importers':
            result = getImporters(graph, args.file!);
            break;
        case 'dependencies':
            result = getDependencies(graph, args.file!);
            break;
        case 'blast_radius':
            result = getBlastRadius(graph, args.files || [args.file!], args.max_depth || 3);
            break;
        case 'key_files':
            result = getKeyFiles(graph, args.top_n || 10);
            break;
        case 'localization':
            result = getLocalizationContext(graph, args.file!, { maxDepth: args.max_depth });
            break;
        default:
            return JSON.stringify({ success: false, error: `Unknown action: ${action}` });
    }

    return JSON.stringify({ success: true, action, result });
}
