import { describe, it, expect, beforeEach, vi } from 'vitest';
import * as fs from 'node:fs/promises';
import * as path from 'node:path';
import * as os from 'node:os';
import { SignalManager, SignalType } from '../memory/signals';

describe('init integration', () => {
  let tempDir: string;
  let signalManager: SignalManager;

  beforeEach(async () => {
    tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'swarm-test-'));
    console.log('[test] Using temp dir:', tempDir);
    signalManager = new SignalManager(tempDir);
  });

  it('creates signal directories on init', async () => {
    const pending = path.join(tempDir, '.swarm', 'signals', 'pending');
    const curated = path.join(tempDir, '.swarm', 'signals', 'curated');
    const rejected = path.join(tempDir, '.swarm', 'signals', 'rejected');

    console.log('[test] Checking pending exists:', await fs.access(pending).then(() => true).catch(() => false));
    console.log('[test] Checking curated exists:', await fs.access(curated).then(() => true).catch(() => false));
    console.log('[test] Checking rejected exists:', await fs.access(rejected).then(() => true).catch(() => false));

    expect(await fs.access(pending).then(() => true).catch(() => false)).toBe(true);
    expect(await fs.access(curated).then(() => true).catch(() => false)).toBe(true);
    expect(await fs.access(rejected).then(() => true).catch(() => false)).toBe(true);
  });

  it('emits signals to pending directory', async () => {
    const id = await signalManager.emit({
      type: SignalType.ARCHITECTURE_FACT,
      confidence: 1.0,
      novelty: 1.0,
      source: 'test',
      taskId: 'TEST',
      summary: 'Test fact',
      context: { raw: 'Test fact' }
    });

    console.log('[test] Emitted signal with id:', id);
    
    const signalPath = path.join(tempDir, '.swarm', 'signals', 'pending', `${id}.json`);
    console.log('[test] Signal file exists:', await fs.access(signalPath).then(() => true).catch(() => false));

    expect(id).toBeDefined();
    expect(id).toContain('sig-');
    expect(await fs.access(signalPath).then(() => true).catch(() => false)).toBe(true);
  });
});