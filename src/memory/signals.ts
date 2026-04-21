import fs from 'node:fs';
import path from 'node:path';
import { 
  SIGNALS_PENDING_DIR, 
  SIGNALS_CURATED_DIR, 
  SIGNALS_REJECTED_DIR 
} from '../config/constants';

export enum SignalType {
  ARCHITECTURE_FACT = 'ARCHITECTURE_FACT',
  DECISION_CANDIDATE = 'DECISION_CANDIDATE',
  ERROR_PATTERN = 'ERROR_PATTERN',
  REGRESSION_PATTERN = 'REGRESSION_PATTERN',
  INCIDENT_PATTERN = 'INCIDENT_PATTERN',
  REVIEW_GUIDANCE = 'REVIEW_GUIDANCE',
  TEST_GUIDANCE = 'TEST_GUIDANCE',
}

export interface Signal {
  type: SignalType;
  confidence: number; // 0.0 - 1.0
  novelty: number;    // 0.0 - 1.0
  taskId: string;
  source: string;     // The tool or agent that emitted the signal
  context: any;       // Detailed data payload
  summary: string;    // Human-readable summary
  timestamp: string;
  id?: string;        // Assigned on emission
}

export class SignalManager {
  private workspaceRoot: string;

constructor(workspaceRoot: string) {
    this.workspaceRoot = workspaceRoot;
    
    const dirs = [
      SIGNALS_PENDING_DIR,
      SIGNALS_CURATED_DIR,
      SIGNALS_REJECTED_DIR
    ];
    for (const d of dirs) {
      const fullPath = path.join(this.workspaceRoot, d);
      if (!fs.existsSync(fullPath)) {
        fs.mkdirSync(fullPath, { recursive: true });
      }
    }
  }

  private ensureDirectoryStructure() {
    const dirs = [
      SIGNALS_PENDING_DIR,
      SIGNALS_CURATED_DIR,
      SIGNALS_REJECTED_DIR
    ];
    for (const d of dirs) {
      const fullPath = path.join(this.workspaceRoot, d);
      if (!fs.existsSync(fullPath)) {
        fs.mkdirSync(fullPath, { recursive: true });
      }
    }
  }

  /**
   * Emits a signal to the pending queue for curation.
   */
  async emit(signalData: Omit<Signal, 'timestamp' | 'id'>): Promise<string> {
    const id = `sig-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
    const signal: Signal = {
      ...signalData,
      id,
      timestamp: new Date().toISOString(),
    };

    const fileName = `${id}.json`;
    const filePath = path.join(this.workspaceRoot, SIGNALS_PENDING_DIR, fileName);
    
    console.log('[SignalManager] emit() -> writing to:', filePath);

    await fs.promises.writeFile(filePath, JSON.stringify(signal, null, 2));
    console.log(`[signal-manager] Signal emitted: ${signal.type} from ${signal.source} -> ${id}`);

    return id;
  }

  /**
   * Promotes a signal to the curated directory.
   */
  async promote(id: string): Promise<void> {
    const sourcePath = path.join(this.workspaceRoot, SIGNALS_PENDING_DIR, `${id}.json`);
    const targetPath = path.join(this.workspaceRoot, SIGNALS_CURATED_DIR, `${id}.json`);
    
    if (fs.existsSync(sourcePath)) {
      await fs.promises.rename(sourcePath, targetPath);
      console.log(`[signal-manager] Signal ${id} promoted to curated.`);
    }
  }

  /**
   * Rejects a signal.
   */
  async reject(id: string): Promise<void> {
    const sourcePath = path.join(this.workspaceRoot, SIGNALS_PENDING_DIR, `${id}.json`);
    const targetPath = path.join(this.workspaceRoot, SIGNALS_REJECTED_DIR, `${id}.json`);
    
    if (fs.existsSync(sourcePath)) {
      await fs.promises.rename(sourcePath, targetPath);
      console.log(`[signal-manager] Signal ${id} rejected.`);
    }
  }

  /**
   * Cleans up expired rejected signals based on retention policy.
   */
  async cleanup(retentionDays: number = 7): Promise<number> {
    const rejectedDir = path.join(this.workspaceRoot, SIGNALS_REJECTED_DIR);
    const files = await fs.promises.readdir(rejectedDir);
    const now = Date.now();
    const threshold = retentionDays * 24 * 60 * 60 * 1000;
    
    let deletedCount = 0;
    for (const file of files) {
      const filePath = path.join(rejectedDir, file);
      const stats = await fs.promises.stat(filePath);
      if (now - stats.mtimeMs > threshold) {
        await fs.promises.unlink(filePath);
        deletedCount++;
      }
    }
    return deletedCount;
  }
}
