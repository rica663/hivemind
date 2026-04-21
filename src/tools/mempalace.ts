import { execSync } from 'node:child_process';
import * as path from 'node:path';
import * as fs from 'node:fs';

/**
 * MemPalace Bridge Tools
 * Handles interaction with the MemPalace CLI using the Inbox Pattern for writes.
 */

import { BridgeContext } from './bridge';

interface MemPalaceArgs {
    command: 'diary_write' | 'search' | 'status' | 'add_drawer' | 'wake_up';
    content?: string;
    query?: string;
    wing?: string;
    room?: string;
    metadata?: Record<string, any>;
}

export async function executeMemPalace(args: MemPalaceArgs, bridgeContext: BridgeContext): Promise<string> {
    const { directory } = bridgeContext;
    
    // Set environment variables cross-platform
    const execOptions = {
        cwd: directory,
        encoding: 'utf8' as const,
        env: {
            ...process.env,
            PYTHONUTF8: '1'
        }
    };
    
    try {
        switch (args.command) {
            case 'status': {
                return execSync(`mempalace status`, execOptions);
            }

            case 'wake_up': {
                const wingAttr = args.wing ? `--wing ${args.wing}` : '';
                return execSync(`mempalace wake-up ${wingAttr}`, execOptions);
            }
            
            case 'diary_write':
            case 'add_drawer': {
                if (!args.content) throw new Error(`${args.command} requires content`);
                
                // Inbox Pattern: Write to file then mine
                const inboxDir = path.join(directory, '.mempalace', 'inbox');
                if (!fs.existsSync(inboxDir)) {
                    fs.mkdirSync(inboxDir, { recursive: true });
                }
                
                const prefix = args.command === 'diary_write' ? 'diary' : 'drawer';
                const filename = `${prefix}_${Date.now()}.md`;
                const filePath = path.join(inboxDir, filename);
                
                // Add metadata to content for better indexing
                let fileContent = `---
type: ${args.command}
wing: ${args.wing || 'default'}
room: ${args.room || 'general'}
timestamp: ${new Date().toISOString()}
---

${args.content}`;

                fs.writeFileSync(filePath, fileContent, 'utf8');
                
                // Ingest the inbox
                const wingAttr = args.wing ? `--wing ${args.wing}` : '';
                const output = execSync(`mempalace mine "${inboxDir}" ${wingAttr}`, execOptions);
                
                // Cleanup processed file (optional, but keep for now for tracing if needed)
                // For a production swarm, we might move to .mempalace/processed/
                
                return `Knowledge filed via Inbox (${filename}).\nMining output:\n${output}`;
            }

            case 'search': {
                if (!args.query) throw new Error('Query required for search');
                const escapedQuery = args.query.replace(/"/g, '\\"');
                const wingAttr = args.wing ? `--wing ${args.wing}` : '';
                const resultsAttr = `--results 5`; // Verified: results, not limit
                return execSync(`mempalace search "${escapedQuery}" ${wingAttr} ${resultsAttr}`, execOptions);
            }

            default:
                return `Unknown command: ${args.command}`;
        }
    } catch (error: any) {
        return `MemPalace Error: ${error.message}\n${error.stderr || ''}`;
    }
}
