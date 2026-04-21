import { describe, it, expect, vi, beforeEach } from 'vitest';
import * as fs from 'node:fs/promises';
import { FileSession } from './file';

vi.mock('node:fs/promises');
vi.mock('node:path');

describe('FileSession', () => {
  const mockDir = '/mock/sessions';
  let store: FileSession;

  beforeEach(() => {
    vi.clearAllMocks();
    store = new FileSession({ dir: mockDir });
  });

  describe('getSessionId', () => {
    it('returns provided sessionId', async () => {
      const s = new FileSession({ sessionId: 's1' });
      expect(await s.getSessionId()).toBe('s1');
    });
  });

  describe('getItems', () => {
    it('returns empty array if file does not exist', async () => {
      (fs.access as ReturnType<typeof vi.fn>).mockRejectedValue({ code: 'ENOENT' });
      (fs.writeFile as ReturnType<typeof vi.fn>).mockResolvedValue(undefined);
      (fs.readFile as ReturnType<typeof vi.fn>).mockResolvedValue('[]');
      
      const items = await store.getItems();
      expect(items).toEqual([]);
    });

    it('returns existing session items', async () => {
      const mockItems = [{ role: 'user' as const, content: 'Hello' }];
      (fs.access as ReturnType<typeof vi.fn>).mockResolvedValue(undefined);
      (fs.readFile as ReturnType<typeof vi.fn>).mockResolvedValue(JSON.stringify(mockItems));

      const items = await store.getItems();
      expect(items).toEqual(mockItems);
    });
  });

  describe('addItems', () => {
    it('appends items and saves', async () => {
      const existingItems: any[] = [{ role: 'user', content: 'Hello' }];
      const newItems: any[] = [{ role: 'assistant', content: 'Hi there' }];

      (fs.access as ReturnType<typeof vi.fn>).mockResolvedValue(undefined);
      (fs.readFile as ReturnType<typeof vi.fn>).mockResolvedValue(JSON.stringify(existingItems));
      (fs.writeFile as ReturnType<typeof vi.fn>).mockResolvedValue(undefined);

      await store.addItems(newItems);

      expect(fs.writeFile).toHaveBeenCalled();
      const lastCall = (fs.writeFile as ReturnType<typeof vi.fn>).mock.calls[0][1];
      const saved = JSON.parse(lastCall);
      expect(saved).toHaveLength(2);
      expect(saved[1].role).toBe('assistant');
    });
  });
});
