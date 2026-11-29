import '@testing-library/jest-dom/vitest';
import { beforeEach, vi } from 'vitest';

type Listener = (changes: Record<string, chrome.storage.StorageChange>, areaName: string) => void;

const listeners = new Set<Listener>();

function createStorageArea(areaName: 'local' | 'session') {
  let store: Record<string, unknown> = {};

  const emitChanges = (changes: Record<string, chrome.storage.StorageChange>) => {
    listeners.forEach((listener) => listener(changes, areaName));
  };

  return {
    async get(keys?: string | string[] | Record<string, unknown> | null) {
      if (!keys) {
        return { ...store };
      }

      if (typeof keys === 'string') {
        return { [keys]: store[keys] };
      }

      if (Array.isArray(keys)) {
        return Object.fromEntries(keys.map((key) => [key, store[key]]));
      }

      return Object.fromEntries(Object.keys(keys).map((key) => [key, store[key] ?? keys[key]]));
    },
    async set(items: Record<string, unknown>) {
      const changes: Record<string, chrome.storage.StorageChange> = {};
      Object.entries(items).forEach(([key, value]) => {
        changes[key] = {
          oldValue: store[key],
          newValue: value
        };
        store[key] = value;
      });
      emitChanges(changes);
    },
    async clear() {
      const changes: Record<string, chrome.storage.StorageChange> = {};
      Object.keys(store).forEach((key) => {
        changes[key] = { oldValue: store[key], newValue: undefined };
      });
      store = {};
      emitChanges(changes);
    },
    async remove(keys: string | string[]) {
      const keyList = Array.isArray(keys) ? keys : [keys];
      const changes: Record<string, chrome.storage.StorageChange> = {};
      keyList.forEach((key) => {
        changes[key] = { oldValue: store[key], newValue: undefined };
        delete store[key];
      });
      emitChanges(changes);
    }
  };
}

const localStorageArea = createStorageArea('local');
const sessionStorageArea = createStorageArea('session');

Object.assign(globalThis, {
  chrome: {
    runtime: {
      sendMessage: vi.fn(async () => undefined),
      onMessage: {
        addListener: vi.fn(),
        removeListener: vi.fn()
      }
    },
    storage: {
      local: localStorageArea,
      session: sessionStorageArea,
      onChanged: {
        addListener: (listener: Listener) => listeners.add(listener),
        removeListener: (listener: Listener) => listeners.delete(listener),
        hasListener: (listener: Listener) => listeners.has(listener)
      }
    },
    tabs: {
      sendMessage: vi.fn(async () => undefined)
    }
  }
});

Object.defineProperty(globalThis.navigator, 'clipboard', {
  configurable: true,
  value: {
    writeText: vi.fn(async () => undefined)
  }
});

beforeEach(async () => {
  vi.clearAllMocks();
  await chrome.storage.local.clear();
  await chrome.storage.session.clear();
});