import { describe, it, expect } from 'vitest';
import { isSourceCodePath, checkToolAuthority } from './authority';

describe('authority guardrails', () => {
  describe('isSourceCodePath', () => {
    it('returns true for TypeScript files', () => {
      expect(isSourceCodePath('src/app.ts')).toBe(true);
      expect(isSourceCodePath('src/components/Button.ts')).toBe(true);
    });

    it('returns true for JavaScript files', () => {
      expect(isSourceCodePath('src/app.js')).toBe(true);
      expect(isSourceCodePath('lib/utils.js')).toBe(true);
    });

    it('returns true for TSX files', () => {
      expect(isSourceCodePath('src/App.tsx')).toBe(true);
      expect(isSourceCodePath('src/components/Button.tsx')).toBe(true);
    });

    it('returns true for JSX files', () => {
      expect(isSourceCodePath('src/App.jsx')).toBe(true);
    });

    it('returns true for Python files', () => {
      expect(isSourceCodePath('src/app.py')).toBe(true);
      expect(isSourceCodePath('scripts/main.py')).toBe(true);
    });

    it('returns true for Go files', () => {
      expect(isSourceCodePath('src/main.go')).toBe(true);
    });

    it('returns true for Java files', () => {
      expect(isSourceCodePath('src/Main.java')).toBe(true);
    });

    it('returns true for C files', () => {
      expect(isSourceCodePath('src/main.c')).toBe(true);
      expect(isSourceCodePath('src/header.h')).toBe(true);
    });

    it('returns true for C++ files', () => {
      expect(isSourceCodePath('src/main.cpp')).toBe(true);
    });

    it('is case-insensitive for extensions', () => {
      expect(isSourceCodePath('src/app.TS')).toBe(true);
      expect(isSourceCodePath('src/app.PY')).toBe(true);
    });

    it('returns false for README.md', () => {
      expect(isSourceCodePath('README.md')).toBe(false);
      expect(isSourceCodePath('docs/README.md')).toBe(false);
    });

    it('returns false for package.json', () => {
      expect(isSourceCodePath('package.json')).toBe(false);
      expect(isSourceCodePath('nested/package.json')).toBe(false);
    });

    it('returns false for tsconfig.json', () => {
      expect(isSourceCodePath('tsconfig.json')).toBe(false);
      expect(isSourceCodePath('config/tsconfig.json')).toBe(false);
    });

    it('returns false for files in .mempalace', () => {
      expect(isSourceCodePath('.mempalace/plan.json')).toBe(false);
      expect(isSourceCodePath('.mempalace/context.md')).toBe(false);
    });

    it('returns false for files in .swarm', () => {
      expect(isSourceCodePath('.swarm/plan.json')).toBe(false);
      expect(isSourceCodePath('.swarm/evidence/task-1.json')).toBe(false);
    });

    it('returns false for files with no extension', () => {
      expect(isSourceCodePath('Makefile')).toBe(false);
      expect(isSourceCodePath('Dockerfile')).toBe(false);
    });

    it('returns false for non-source extensions', () => {
      expect(isSourceCodePath('data.csv')).toBe(false);
      expect(isSourceCodePath('config.yaml')).toBe(false);
      expect(isSourceCodePath('style.css')).toBe(false);
    });
  });

  describe('checkToolAuthority', () => {
    describe('architect agent', () => {
      it('allows read operations', () => {
        const result = checkToolAuthority('architect', 'read_file', { path: 'src/app.ts' });
        expect(result.allowed).toBe(true);
      });

      it('allows edit_file on non-source paths', () => {
        const result = checkToolAuthority('architect', 'edit_file', { path: 'README.md' });
        expect(result.allowed).toBe(true);
      });

      it('allows edit_file on .mempalace paths', () => {
        const result = checkToolAuthority('architect', 'edit_file', { path: '.mempalace/context.md' });
        expect(result.allowed).toBe(true);
      });

      it('allows edit_file on .swarm paths', () => {
        const result = checkToolAuthority('architect', 'edit_file', { path: '.swarm/plan.json' });
        expect(result.allowed).toBe(true);
      });

      it('blocks edit_file on source code paths', () => {
        const result = checkToolAuthority('architect', 'edit_file', { path: 'src/app.ts' });
        
        expect(result.allowed).toBe(false);
        expect(result.reason).toContain('GOVERNANCE_LOCK');
        expect(result.reason).toContain('src/app.ts');
      });

      it('blocks write_file on source code paths', () => {
        const result = checkToolAuthority('architect', 'write_file', { path: 'src/new.ts' });
        
        expect(result.allowed).toBe(false);
        expect(result.reason).toContain('GOVERNANCE_LOCK');
      });

      it('blocks patch on source code paths', () => {
        const result = checkToolAuthority('architect', 'patch', { path: 'lib/utils.ts' });
        
        expect(result.allowed).toBe(false);
        expect(result.reason).toContain('GOVERNANCE_LOCK');
      });

      it('allows edit_file when path is not a string', () => {
        const result = checkToolAuthority('architect', 'edit_file', { path: 123 });
        expect(result.allowed).toBe(true);
      });

      it('allows edit_file when path is undefined', () => {
        const result = checkToolAuthority('architect', 'edit_file', {});
        expect(result.allowed).toBe(true);
      });

      it('allows edit_file when args has filePath property', () => {
        const result = checkToolAuthority('architect', 'edit_file', { filePath: 'src/app.ts' });
        expect(result.allowed).toBe(false);
      });

      it('allows edit_file when args has file property', () => {
        const result = checkToolAuthority('architect', 'edit_file', { file: 'src/app.ts' });
        expect(result.allowed).toBe(false);
      });

      it('is case-insensitive for architect', () => {
        const result1 = checkToolAuthority('Architect', 'edit_file', { path: 'src/app.ts' });
        const result2 = checkToolAuthority('ARCHITECT', 'edit_file', { path: 'src/app.ts' });
        
        expect(result1.allowed).toBe(false);
        expect(result2.allowed).toBe(false);
      });
    });

    describe('non-architect agents', () => {
      it('allows coder to edit source files', () => {
        const result = checkToolAuthority('coder', 'edit_file', { path: 'src/app.ts' });
        expect(result.allowed).toBe(true);
      });

      it('allows reviewer to edit files', () => {
        const result = checkToolAuthority('reviewer', 'edit_file', { path: 'src/app.ts' });
        expect(result.allowed).toBe(true);
      });

      it('blocks sme from editing source files', () => {
        const result = checkToolAuthority('sme', 'edit_file', { path: 'src/app.ts' });
        expect(result.allowed).toBe(false);
        expect(result.reason).toContain('GOVERNANCE_LOCK');
      });

      it('blocks explorer from writing new files', () => {
        const result = checkToolAuthority('explorer', 'write_file', { path: 'src/new.ts' });
        expect(result.allowed).toBe(false);
        expect(result.reason).toContain('GOVERNANCE_LOCK');
      });
    });

    describe('write tools', () => {
      it('blocks edit_file for architect', () => {
        const result = checkToolAuthority('architect', 'edit_file', { path: 'src/app.ts' });
        expect(result.allowed).toBe(false);
      });

      it('blocks write_file for architect', () => {
        const result = checkToolAuthority('architect', 'write_file', { path: 'src/app.ts' });
        expect(result.allowed).toBe(false);
      });

      it('blocks patch for architect', () => {
        const result = checkToolAuthority('architect', 'patch', { path: 'src/app.ts' });
        expect(result.allowed).toBe(false);
      });

      it('allows non-write tools for architect', () => {
        const result1 = checkToolAuthority('architect', 'command', { command: 'ls' });
        const result2 = checkToolAuthority('architect', 'shell', { command: 'ls' });
        
        expect(result1.allowed).toBe(true);
        expect(result2.allowed).toBe(true);
      });
    });
  });
});
