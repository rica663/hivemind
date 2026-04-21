#!/usr/bin/env npx tsx
import { MasterPlugin } from './src/index';
import fs from 'node:fs';
import path from 'node:path';

const GOAL = process.argv[2] || 'Create a landing page';
const DIR = process.cwd();

async function main() {
  console.log(`\n🚀 Running swarm in: ${DIR}`);
  console.log(`🎯 Goal: ${GOAL}\n`);

  const mockClient = {
    command: async (cmd: any) => ({ text: async () => 'mock output' }),
    fs: { read: async (p: any) => '' }
  };

  try {
    const plugin = await MasterPlugin({
      directory: DIR,
      client: mockClient as any,
      worktree: 'main'
    });

    const tool = plugin.tool?.run_swarm;
    if (!tool) {
      console.error('❌ No run_swarm tool found');
      process.exit(1);
    }

    const result = await tool.execute({ goal: GOAL, mode: 'cheap' }, { directory: DIR });
    console.log(`\n✅ Result:\n${result}\n`);
    
    const files = fs.readdirSync(DIR);
    console.log(`📁 Files in ${DIR}:`);
    files.forEach(f => console.log(`   - ${f}`));
  } catch (e: any) {
    console.error(`❌ Error: ${e.message}`);
    console.error(e.stack);
    process.exit(1);
  }
}

main();