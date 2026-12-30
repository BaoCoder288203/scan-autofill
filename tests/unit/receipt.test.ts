import { describe, expect, it, vi } from 'vitest';
import {
  reserve,
  resolveReceipt,
  unresolved,
} from '../../apps/mobile/src/receipt';
const files = vi.hoisted(() => new Set<string>());
vi.mock('expo-file-system', () => ({
  Paths: { document: 'doc' },
  File: class {
    constructor(
      _dir: string,
      private name: string
    ) {}
    get exists() {
      return files.has(this.name);
    }
    create() {
      files.add(this.name);
    }
    delete() {
      files.delete(this.name);
    }
  },
}));
describe('Pending receipt marker', () => {
  it('guards a second click even after remount and isolates accounts and hotels', async () => {
    expect(reserve('a', 'g1:d2')).toBe(true);
    vi.resetModules();
    const restarted = await import('../../apps/mobile/src/receipt');
    expect(restarted.unresolved('a', 'g1:d2')).toBe(true);
    expect(restarted.reserve('a', 'g1:d2')).toBe(false);
    expect(unresolved('b', 'g1:d2')).toBe(false);
    expect(unresolved('a', 'g1:d3')).toBe(false);
    expect(resolveReceipt('a', 'g1:d2')).toBe(true);
    expect(unresolved('a', 'g1:d2')).toBe(false);
  });
});
