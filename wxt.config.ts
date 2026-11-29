import path from 'node:path';
import { readFileSync } from 'node:fs';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'wxt';

const packageJson = JSON.parse(
  readFileSync(new URL('./package.json', import.meta.url), 'utf8'),
) as { version?: string };

const appName = process.env.VITE_APP_NAME ?? 'Kimchigoose AI Translator';
const manifestVersion = process.env.EXTENSION_VERSION ?? packageJson.version ?? '0.1.0';
const isDev = process.env.NODE_ENV === 'development';

export default defineConfig({
  srcDir: 'src',
  modules: ['@wxt-dev/module-react'],
  dev: {
    reloadCommand: false,
  },
  manifest: {
    // key is only for local dev to stabilize extension ID; CWS rejects it
    ...(isDev ? { key: 'MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEAsEGAGRw7b2fNSSnRrmaNdksgJcF4qmwsKTy4n4PJkylfV3HQ5ISd6RYf/y2FlbZz3jk4c70BCa0wUT81H7wQIvZdrZoNF1vAraHPwpFyDna05dg9Nf9SFntAiahKgcjCFSB2c8+LUZvqJSQk20MSz/topRX9RDvdmUZ1R0/0sRLcDYCxu3bnxdfR//Zh3Ccr3MnexvrxXyaeHIc/VZTPmyg30XyH2c59dTwHylRlW8lseaycvaU8HmqVggiKbOiA07WL6gmJkjHjcGgGTTI40kdylVrCE0Mgr88PZV11oEbdOE2E6jtdDTyYEOF4IC7ANY5U1Zth9UeriR5Hqz1sZwIDAQAB' } : {}),
    name: appName,
    description: 'Capture any region on a webpage or image, extract text with OCR, and translate it inline or in the side panel.',
    version: manifestVersion,
    default_locale: 'en',
    permissions: ['activeTab', 'contextMenus', 'offscreen', 'sidePanel', 'storage'],
    host_permissions: ['<all_urls>'],
    web_accessible_resources: [
      {
        resources: ['tesseract/*'],
        matches: ['<all_urls>']
      }
    ],
    icons: {
      16: 'icon-16.png',
      32: 'icon-32.png',
      48: 'icon-48.png',
      96: 'icon-96.png',
      128: 'icon-128.png'
    },
    commands: {
      'activate-selection': {
        suggested_key: {
          default: 'Ctrl+Shift+Y',
          mac: 'Command+Shift+Y'
        },
        description: 'Activate region selection for OCR translation'
      },
      'inline-translate': {
        suggested_key: {
          default: 'Ctrl+Shift+L',
          mac: 'Command+Shift+L'
        },
        description: 'Select region and show inline translation overlay'
      },
      _execute_action: {
        suggested_key: {
          default: 'Alt+Shift+T',
          mac: 'Alt+Shift+T'
        }
      }
    },
    action: {
      default_title: appName,
      default_icon: {
        16: 'icon-16.png',
        32: 'icon-32.png'
      }
    },
    side_panel: {
      default_path: 'sidepanel.html'
    }
  },
  vite: () => ({
    plugins: [tailwindcss()],
    resolve: {
      alias: {
        '@shared': path.resolve(__dirname, 'shared')
      }
    },
    optimizeDeps: {
      exclude: ['tesseract.js']
    }
  })
});