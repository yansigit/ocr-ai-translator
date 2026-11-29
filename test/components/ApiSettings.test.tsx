import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ApiSettings } from '@/components/ApiSettings';
import { DEFAULT_SETTINGS } from '@/utils/constants';

describe('ApiSettings', () => {
  it('emits changes for language updates and test connection clicks', () => {
    const onChange = vi.fn();
    const onTestConnection = vi.fn();

    render(
      <ApiSettings
        connectionMessage={null}
        connectionStatus="idle"
        draft={DEFAULT_SETTINGS}
        onChange={onChange}
        onTestConnection={onTestConnection}
      />,
    );

    fireEvent.change(screen.getByLabelText('Source'), { target: { value: 'ja' } });
    expect(onChange).toHaveBeenCalled();

    expect(screen.queryByRole('button', { name: /save/i })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /test connection/i }));
    expect(onTestConnection).toHaveBeenCalled();
  });
});