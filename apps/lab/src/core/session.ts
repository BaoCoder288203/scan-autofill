import { type RatingMode } from './generator';

export type InspectorTab = 'generate' | 'batch' | 'history';

export interface MockSessionState {
  remember: boolean;
  authenticated: boolean;
  personaId: string;
  expiresAt: number | null;
  expired: boolean;
  loggedOut: boolean;
  inspectorOpen: boolean;
  activeTab: InspectorTab;
  ratingMode: RatingMode;
  storageMode: 'localStorage' | 'memory';
}

export const SESSION_STORAGE_KEY = 'ha.lab.session.v2';
export const SESSION_TTL_MS = 7 * 24 * 3600_000;

const DEFAULT_PERSONA_ID = 'qa-persona-local-01';

let memoryFallback: string | null = null;

export function createDefaultSessionState(
  storageMode: 'localStorage' | 'memory' = 'localStorage'
): MockSessionState {
  return {
    remember: false,
    authenticated: false,
    personaId: DEFAULT_PERSONA_ID,
    expiresAt: null,
    expired: false,
    loggedOut: false,
    inspectorOpen: true,
    activeTab: 'generate',
    ratingMode: '4-5',
    storageMode,
  };
}

function safeReadStorage(): { raw: string | null; mode: 'localStorage' | 'memory' } {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return { raw: window.localStorage.getItem(SESSION_STORAGE_KEY), mode: 'localStorage' };
    }
  } catch {
    // localStorage blocked; fall back to RAM
  }
  return { raw: memoryFallback, mode: 'memory' };
}

function safeWriteStorage(value: string | null): 'localStorage' | 'memory' {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      if (value === null) {
        window.localStorage.removeItem(SESSION_STORAGE_KEY);
      } else {
        window.localStorage.setItem(SESSION_STORAGE_KEY, value);
      }
      return 'localStorage';
    }
  } catch {
    // localStorage blocked
  }
  memoryFallback = value;
  return 'memory';
}

export function loadMockSession(now: number = Date.now()): MockSessionState {
  const { raw, mode } = safeReadStorage();
  if (!raw) {
    return createDefaultSessionState(mode);
  }
  try {
    const parsed = JSON.parse(raw) as Partial<MockSessionState>;
    if (!parsed.remember) {
      return createDefaultSessionState(mode);
    }
    const expiresAt = typeof parsed.expiresAt === 'number' ? parsed.expiresAt : null;
    const isExpired = Boolean(parsed.expired || (expiresAt !== null && now >= expiresAt));

    const loggedOut = Boolean(parsed.loggedOut);
    return {
      remember: true,
      authenticated: !isExpired && !loggedOut,
      personaId:
        typeof parsed.personaId === 'string' && parsed.personaId
          ? parsed.personaId
          : DEFAULT_PERSONA_ID,
      expiresAt,
      expired: isExpired,
      loggedOut,
      inspectorOpen:
        typeof parsed.inspectorOpen === 'boolean' ? parsed.inspectorOpen : true,
      activeTab:
        parsed.activeTab === 'generate' ||
        parsed.activeTab === 'batch' ||
        parsed.activeTab === 'history'
          ? parsed.activeTab
          : 'generate',
      ratingMode: parsed.ratingMode === '1-5' ? '1-5' : '4-5',
      storageMode: mode,
    };
  } catch {
    return createDefaultSessionState(mode);
  }
}

export function saveMockSession(state: MockSessionState): MockSessionState {
  if (!state.remember) {
    const mode = safeWriteStorage(null);
    return { ...state, storageMode: mode };
  }

  // Persist ONLY non-sensitive UI & mock persona metadata (never form text or photos)
  const sanitized = {
    remember: true,
    authenticated: state.authenticated,
    personaId: state.personaId,
    expiresAt: state.expiresAt ?? Date.now() + SESSION_TTL_MS,
    expired: state.expired,
    loggedOut: state.loggedOut,
    inspectorOpen: state.inspectorOpen,
    activeTab: state.activeTab,
    ratingMode: state.ratingMode,
  };

  const mode = safeWriteStorage(JSON.stringify(sanitized));
  return {
    ...state,
    expiresAt: sanitized.expiresAt,
    storageMode: mode,
  };
}

export function clearMockSessionStorage(): void {
  memoryFallback = null;
  safeWriteStorage(null);
}
