import { beforeEach, describe, expect, it } from 'vitest';
import {
  SESSION_STORAGE_KEY,
  clearMockSessionStorage,
  createDefaultSessionState,
  loadMockSession,
  saveMockSession,
} from '../../apps/lab/src/core/session';

describe('mock session lifecycle', () => {
  beforeEach(() => {
    clearMockSessionStorage();
  });

  it('defaults remember to false and does not write localStorage', () => {
    const state = loadMockSession();
    expect(state.remember).toBe(false);
    saveMockSession(state);
    expect(window.localStorage.getItem(SESSION_STORAGE_KEY)).toBeNull();
  });

  it('persists only UI & mock persona metadata when remember is enabled', () => {
    const next = saveMockSession({
      ...createDefaultSessionState(),
      remember: true,
      activeTab: 'history',
      ratingMode: '1-5',
    });
    expect(next.storageMode).toBe('localStorage');
    const loaded = loadMockSession();
    expect(loaded.remember).toBe(true);
    expect(loaded.activeTab).toBe('history');
    expect(loaded.ratingMode).toBe('1-5');
  });

  it('detects expired mock session', () => {
    saveMockSession({
      ...createDefaultSessionState(),
      remember: true,
      expiresAt: 1000,
    });
    const loaded = loadMockSession(2000);
    expect(loaded.expired).toBe(true);
  });
});
