import type {
  AppSettings,
  AuthState,
  TranslationHistoryItem,
  TranslationState
} from '@/lib/types';
import { DEFAULT_AUTH_STATE, DEFAULT_SETTINGS, DEFAULT_TRANSLATION_STATE, STORAGE_KEYS } from '@/utils/constants';

type StorageAreaName = 'local' | 'session';

function getStorageArea(area: StorageAreaName): chrome.storage.StorageArea {
  if (area === 'session' && chrome.storage.session) {
    return chrome.storage.session;
  }

  return chrome.storage.local;
}

async function readStorage<T>(area: StorageAreaName, key: string, fallback: T): Promise<T> {
  const result = await getStorageArea(area).get(key);
  return (result[key] as T | undefined) ?? fallback;
}

async function writeStorage<T>(area: StorageAreaName, key: string, value: T): Promise<T> {
  await getStorageArea(area).set({ [key]: value });
  return value;
}

export function normalizeSettings(settings?: Partial<AppSettings>): AppSettings {
  const next = settings ?? {};

  return {
    sourceLanguage: next.sourceLanguage ?? DEFAULT_SETTINGS.sourceLanguage,
    targetLanguage: next.targetLanguage ?? DEFAULT_SETTINGS.targetLanguage,
    autoOpenSidePanel: next.autoOpenSidePanel ?? DEFAULT_SETTINGS.autoOpenSidePanel,
    saveHistory: next.saveHistory ?? DEFAULT_SETTINGS.saveHistory,
    maxHistoryItems: next.maxHistoryItems ?? DEFAULT_SETTINGS.maxHistoryItems,
    useOfflineFallback: next.useOfflineFallback ?? DEFAULT_SETTINGS.useOfflineFallback,
    theme: next.theme ?? DEFAULT_SETTINGS.theme,
    imageQuality: next.imageQuality ?? DEFAULT_SETTINGS.imageQuality,
    maxImageDimension: next.maxImageDimension ?? DEFAULT_SETTINGS.maxImageDimension,
  };
}

export async function getSettings(): Promise<AppSettings> {
  const raw = await readStorage<Partial<AppSettings>>('local', STORAGE_KEYS.settings, DEFAULT_SETTINGS);
  const normalized = normalizeSettings(raw);
  if (JSON.stringify(raw) !== JSON.stringify(normalized)) {
    await writeStorage('local', STORAGE_KEYS.settings, normalized);
  }
  return normalized;
}

export async function saveSettings(partial: Partial<AppSettings>): Promise<AppSettings> {
  const current = await getSettings();
  const merged = normalizeSettings({ ...current, ...partial });
  return writeStorage('local', STORAGE_KEYS.settings, merged);
}

// ── Device ID (anonymous guest identification) ──

const DEVICE_ID_KEY = 'deviceId';

export async function getDeviceId(): Promise<string> {
  const result = await chrome.storage.local.get(DEVICE_ID_KEY);
  if (result[DEVICE_ID_KEY]) {
    return result[DEVICE_ID_KEY] as string;
  }
  const id = crypto.randomUUID();
  await chrome.storage.local.set({ [DEVICE_ID_KEY]: id });
  return id;
}

// ── Guest Usage Tracking ──

interface GuestUsage {
  date: string;
  count: number;
}

const GUEST_USAGE_KEY = 'guestUsage';

export async function getGuestUsage(): Promise<GuestUsage> {
  const today = new Date().toISOString().slice(0, 10);
  const stored = await readStorage<GuestUsage>('local', GUEST_USAGE_KEY, { date: today, count: 0 });
  if (stored.date !== today) {
    return { date: today, count: 0 };
  }
  return stored;
}

export async function setGuestUsage(count: number): Promise<void> {
  const today = new Date().toISOString().slice(0, 10);
  await writeStorage('local', GUEST_USAGE_KEY, { date: today, count });
}

// ── Auth ──

export async function getAuthState(): Promise<AuthState> {
  return readStorage<AuthState>('local', STORAGE_KEYS.auth, DEFAULT_AUTH_STATE);
}

export async function setAuthState(state: AuthState): Promise<AuthState> {
  return writeStorage('local', STORAGE_KEYS.auth, state);
}

export async function clearAuthState(): Promise<void> {
  await writeStorage('local', STORAGE_KEYS.auth, DEFAULT_AUTH_STATE);
}

// ── History ──

export async function getHistory(): Promise<TranslationHistoryItem[]> {
  return readStorage<TranslationHistoryItem[]>('local', STORAGE_KEYS.history, []);
}

export async function setHistory(history: TranslationHistoryItem[]): Promise<TranslationHistoryItem[]> {
  return writeStorage('local', STORAGE_KEYS.history, history);
}

export async function addHistoryItem(item: TranslationHistoryItem): Promise<void> {
  const settings = await getSettings();
  if (!settings.saveHistory) {
    return;
  }

  const history = await getHistory();
  await setHistory([item, ...history].slice(0, settings.maxHistoryItems));
}

export async function removeHistoryItem(id: string): Promise<void> {
  const history = await getHistory();
  await setHistory(history.filter((item) => item.id !== id));
}

export async function clearAllHistory(): Promise<void> {
  await setHistory([]);
}

// ── Translation State ──

export async function getTranslationState(): Promise<TranslationState> {
  return readStorage<TranslationState>('session', STORAGE_KEYS.translationState, DEFAULT_TRANSLATION_STATE);
}

export async function setTranslationState(
  partial: Partial<TranslationState>,
): Promise<TranslationState> {
  const nextState: TranslationState = {
    ...(await getTranslationState()),
    ...partial,
    lastUpdatedAt: Date.now()
  };
  return writeStorage('session', STORAGE_KEYS.translationState, nextState);
}

export async function resetTranslationState(): Promise<TranslationState> {
  return writeStorage('session', STORAGE_KEYS.translationState, DEFAULT_TRANSLATION_STATE);
}
