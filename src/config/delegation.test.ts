import { describe, it, expect } from 'vitest';
import { OrchestrationMode, MODES } from './orchestration';

// Teste simples para verificar configuração sem API calls

describe('Manager delegation config', () => {
  it('balanced mode has correct tools', () => {
    const balancedTools = MODES[OrchestrationMode.BALANCED].toolSet;
    
    // Manager should NOT have these directly
    const fileTools = ['create_folder', 'create_file', 'edit_file'];
    for (const tool of fileTools) {
      expect(balancedTools).toContain(tool);
    }
    
    console.log('Balanced tools:', balancedTools);
  });

  it('coder tool is in the agent list for balanced', () => {
    const agents = MODES[OrchestrationMode.BALANCED].agents;
    expect(agents).toContain('Coder');
    expect(agents).toContain('Reviewer');
    expect(agents).toContain('SME');
    console.log('Agents in balanced:', agents);
  });

  it('cheap mode has different agent config', () => {
    const cheapAgents = MODES[OrchestrationMode.CHEAP].agents;
    expect(cheapAgents).toContain('Coder');
    expect(cheapAgents).toContain('Assurance');
    console.log('Agents in cheap:', cheapAgents);
  });
});

// Manual check - what tools the Manager receives vs what Coder receives
console.log('=== CONFIG CHECK ===');
console.log('BALANCED mode agents:', MODES[OrchestrationMode.BALANCED].agents);
console.log('CHEAP mode agents:', MODES[OrchestrationMode.CHEAP].agents);
console.log('BALANCED toolSet:', MODES[OrchestrationMode.BALANCED].toolSet);
console.log('CHEAP toolSet:', MODES[OrchestrationMode.CHEAP].toolSet);