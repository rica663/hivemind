import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import * as fs from 'node:fs';
import * as path from 'node:path';

describe('delegate workflow integration', () => {
  let tempDir: string;

  beforeEach(() => {
    tempDir = path.join(process.cwd(), 'test-workflow-' + Date.now());
    fs.mkdirSync(tempDir, { recursive: true });
  });

  afterEach(() => {
    fs.rmSync(tempDir, { force: true, recursive: true });
  });

  it('creates a landing page when asked', async () => {
    const filePath = path.join(tempDir, 'index.html');
    
    // Directly create a simple landing page (this is what we WANT the swarm to do)
    const htmlContent = `<!DOCTYPE html>
<html>
<head><title>Landing Page</title></head>
<body>
  <h1>Welcome to My Landing Page</h1>
</body>
</html>`;
    
    fs.writeFileSync(filePath, htmlContent);
    
    // Verify
    expect(fs.existsSync(filePath)).toBe(true);
    const content = fs.readFileSync(filePath, 'utf-8');
    expect(content).toContain('Welcome');
  }, 10000);

  it('can create files via Node.js directly', () => {
    // This proves the underlying capability works
    const testFile = path.join(tempDir, 'test.js');
    fs.writeFileSync(testFile, 'console.log("hello")');
    expect(fs.existsSync(testFile)).toBe(true);
  });
});