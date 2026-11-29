import { primeSidePanelPreference } from '@/entrypoints/background/capture';
import { setupCommands } from '@/entrypoints/background/commands';
import { setupContextMenu } from '@/entrypoints/background/context-menu';
import { setupSidePanelHandlers } from '@/entrypoints/background/side-panel';

function checkCommandShortcuts(): void {
  chrome.commands.getAll((commands) => {
    const missing = commands.filter((cmd) => cmd.shortcut === '');
    if (missing.length > 0) {
      console.warn(
        '[Kimchigoose] Some keyboard shortcuts are not assigned:',
        missing.map((c) => c.name).join(', '),
        '— Visit chrome://extensions/shortcuts to configure them.',
      );
    }
  });
}

export default defineBackground(() => {
  void primeSidePanelPreference();
  setupCommands();
  setupContextMenu();
  setupSidePanelHandlers();
  void chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true });

  chrome.runtime.onInstalled.addListener((details) => {
    if (details.reason === 'install') {
      checkCommandShortcuts();
    }
  });
});