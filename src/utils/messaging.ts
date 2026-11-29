import type {
  AppSettings,
  ConnectionTestResult,
  CropImageRequest,
  CropImageResponse,
  InlineErrorPayload,
  InlineLoadingPayload,
  InlineResultPayload,
  SelectionCompletePayload,
  TranslationHistoryItem,
  TranslationResult
} from '@/lib/types';

export type TabMessage =
  | { type: 'selection:start' }
  | { type: 'selection:start-inline' }
  | { type: 'selection:cancel' }
  | { type: 'inline:show-result'; payload: InlineResultPayload }
  | { type: 'inline:show-loading'; payload: InlineLoadingPayload }
  | { type: 'inline:show-error'; payload: InlineErrorPayload };

export type RuntimeMessage =
  | { type: 'selection:complete'; payload: SelectionCompletePayload }
  | { type: 'selection:cancelled' }
  | { type: 'inline-selection:complete'; payload: SelectionCompletePayload }
  | { type: 'sidepanel:trigger-capture' }
  | { type: 'sidepanel:fetch-history' }
  | { type: 'sidepanel:delete-history'; payload: { id: string } }
  | { type: 'sidepanel:clear-history' }
  | { type: 'sidepanel:fetch-settings' }
  | { type: 'sidepanel:save-settings'; payload: Partial<AppSettings> }
  | { type: 'sidepanel:test-connection' }
  | { type: 'sidepanel:retry-translation'; payload: { historyId: string } }
  | { type: 'offscreen:crop-image'; payload: CropImageRequest };

export interface RuntimeResponseMap {
  'selection:complete': void;
  'selection:cancelled': void;
  'inline-selection:complete': void;
  'sidepanel:trigger-capture': void;
  'sidepanel:fetch-history': TranslationHistoryItem[];
  'sidepanel:delete-history': void;
  'sidepanel:clear-history': void;
  'sidepanel:fetch-settings': AppSettings;
  'sidepanel:save-settings': AppSettings;
  'sidepanel:test-connection': ConnectionTestResult;
  'sidepanel:retry-translation': TranslationResult;
  'offscreen:crop-image': CropImageResponse;
}

export function sendTabMessage(tabId: number, message: TabMessage): Promise<void> {
  return chrome.tabs.sendMessage(tabId, message) as Promise<void>;
}

export function sendRuntimeMessage<T extends RuntimeMessage['type']>(
  message: Extract<RuntimeMessage, { type: T }>,
): Promise<RuntimeResponseMap[T]> {
  return chrome.runtime.sendMessage(message) as Promise<RuntimeResponseMap[T]>;
}