import { BridgeContext } from './bridge';
import { SignalType } from '../memory/signals';
import * as fs from 'node:fs';
import * as path from 'node:path';

/**
 * Execute a repository bootstrap discovery.
 */
export async function executeInit(args: any, bridgeContext: BridgeContext): Promise<string> {
  const { signalManager, directory } = bridgeContext;

  const facts: string[] = [];
  
  // 1. Detect Core Tech Stack - use fs directly
  try {
    const rootFiles = fs.readdirSync(directory);
  
    if (rootFiles.includes('package.json')) {
      const pkgContent = fs.readFileSync(path.join(directory, 'package.json'), 'utf8');
      const pkg = JSON.parse(pkgContent || '{}');
      facts.push(`Project "${pkg.name}" version ${pkg.version} detected.`);
    }

    if (rootFiles.includes('tsconfig.json')) {
      facts.push('TypeScript configuration detected.');
    }

    // 2. Map Key Directories
    const commonDirs = ['src', 'lib', 'test', 'docs', 'tools'];
    for (const dir of commonDirs) {
      if (rootFiles.includes(dir)) {
        facts.push(`Key directory: /${dir}`);
      }
    }
  } catch (e) {
    return `Init error: ${e}`;
  }

  // 3. Emit Boot Signals
  for (const fact of facts) {
    await signalManager.emit({
      type: SignalType.ARCHITECTURE_FACT,
      confidence: 1.0,
      novelty: 1.0,
      source: 'init',
      taskId: 'BOOTSTRAP',
      summary: fact,
      context: { raw: fact }
    });
  }

  return `Bootstrap complete. Emitted ${facts.length} ARCHITECTURE_FACT signals.`;
}
