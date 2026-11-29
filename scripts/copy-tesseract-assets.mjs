/**
 * Copies Tesseract.js worker and core WASM assets from node_modules
 * into public/tesseract/ so they are bundled with the extension
 * instead of loaded from CDN at runtime (Chrome Web Store remote code policy).
 */
import { createRequire } from 'node:module';
import { copyFileSync, mkdirSync, existsSync } from 'node:fs';
import path from 'node:path';

const require = createRequire(import.meta.url);

const destDir = path.resolve(import.meta.dirname, '..', 'public', 'tesseract');
mkdirSync(destDir, { recursive: true });

// 1. Tesseract.js worker
const workerSrc = require.resolve('tesseract.js/dist/worker.min.js');
copyFileSync(workerSrc, path.join(destDir, 'worker.min.js'));

// 2. Tesseract.js-core WASM files (resolve from tesseract.js context for pnpm compat)
const tesseractJsDir = path.dirname(require.resolve('tesseract.js/package.json'));
const coreRequire = createRequire(path.join(tesseractJsDir, 'index.js'));
const coreDir = path.dirname(coreRequire.resolve('tesseract.js-core/package.json'));

const coreFiles = [
  'tesseract-core-simd-lstm.wasm.js',
  'tesseract-core-simd-lstm.wasm',
];

for (const file of coreFiles) {
  const src = path.join(coreDir, file);
  if (!existsSync(src)) {
    console.error(`Missing: ${src}`);
    process.exit(1);
  }
  copyFileSync(src, path.join(destDir, file));
}

console.log(`Tesseract assets copied to public/tesseract/ (${coreFiles.length + 1} files)`);
