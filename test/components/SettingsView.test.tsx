import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { sendRuntimeMessage } = vi.hoisted(() => ({
  sendRuntimeMessage: vi.fn(),
}));

vi.mock('@/utils/messaging', () => ({
  sendRuntimeMessage,
}));

vi.mock('@/hooks/useConnectionStatus', () => ({
  useConnectionStatus: () => ({
    status: 'idle' as const,
    result: null,
    testConnection: vi.fn(),
  }),
}));

import { SettingsView } from '@/entrypoints/sidepanel/views/SettingsView';
import { DEFAULT_SETTINGS } from '@/utils/constants';

describe('SettingsView', () => {
  afterEach(() => {
    cleanup();
  });

  beforeEach(() => {
    sendRuntimeMessage.mockReset();
    sendRuntimeMessage.mockImplementation(async (message: { type: string; payload?: typeof DEFAULT_SETTINGS }) => {
      if (message.type === 'sidepanel:fetch-settings') {
        return DEFAULT_SETTINGS;
      }

      if (message.type === 'sidepanel:save-settings') {
        return {
          ...DEFAULT_SETTINGS,
          ...message.payload,
        };
      }

      throw new Error(`Unexpected message type: ${message.type}`);
    });
  });

  it('does not save on initial render but auto-saves language changes', async () => {
    render(<SettingsView />);

    const sourceSelect = await screen.findByLabelText('Source');

    expect(sendRuntimeMessage).toHaveBeenCalledTimes(1);
    expect(sendRuntimeMessage).toHaveBeenNthCalledWith(1, { type: 'sidepanel:fetch-settings' });

    fireEvent.change(sourceSelect, { target: { value: 'ja' } });

    await waitFor(() => {
      expect(sendRuntimeMessage).toHaveBeenNthCalledWith(2, {
        type: 'sidepanel:save-settings',
        payload: expect.objectContaining({ sourceLanguage: 'ja' }),
      });
    });
  });

  it('auto-saves toggle changes immediately', async () => {
    render(<SettingsView />);

    const toggle = await screen.findByLabelText('Auto-open side panel');
    fireEvent.click(toggle);

    await waitFor(() => {
      expect(sendRuntimeMessage).toHaveBeenCalledWith({
        type: 'sidepanel:save-settings',
        payload: expect.objectContaining({ autoOpenSidePanel: false }),
      });
    });
  });
});