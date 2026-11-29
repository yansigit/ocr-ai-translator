import { ConfigurationError } from './errors';

const PBKDF2_ITERATIONS = 100_000; // Cloudflare Workers limits PBKDF2 to 100K iterations
const SALT_LENGTH = 16;
const HASH_LENGTH = 32;

export async function hashPassword(password: string): Promise<string> {
  const salt = crypto.getRandomValues(new Uint8Array(SALT_LENGTH));
  const key = await deriveKey(password, salt);
  const hashBuffer = await crypto.subtle.exportKey('raw', key) as ArrayBuffer;
  const hash = new Uint8Array(hashBuffer);

  // Store as: iterations:salt:hash (all base64)
  return `${PBKDF2_ITERATIONS}:${toBase64(salt)}:${toBase64(hash)}`;
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [iterStr, saltB64, hashB64] = stored.split(':');
  const iterations = parseInt(iterStr, 10);
  const salt = fromBase64(saltB64);
  const expectedHash = fromBase64(hashB64);

  const key = await deriveKey(password, salt, iterations);
  const hashBuffer = await crypto.subtle.exportKey('raw', key) as ArrayBuffer;
  const actualHash = new Uint8Array(hashBuffer);

  return timingSafeEqual(actualHash, expectedHash);
}

async function deriveKey(password: string, salt: Uint8Array, iterations = PBKDF2_ITERATIONS): Promise<CryptoKey> {
  const passwordKey = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(password),
    'PBKDF2',
    false,
    ['deriveBits', 'deriveKey'],
  );

  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt, iterations, hash: 'SHA-256' },
    passwordKey,
    { name: 'AES-GCM', length: HASH_LENGTH * 8 },
    true,
    ['encrypt'],
  );
}

function timingSafeEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let result = 0;
  for (let i = 0; i < a.length; i++) {
    result |= a[i] ^ b[i];
  }
  return result === 0;
}

function toBase64(buf: Uint8Array): string {
  return btoa(String.fromCharCode(...buf));
}

function fromBase64(str: string): Uint8Array {
  return Uint8Array.from(atob(str), (c) => c.charCodeAt(0));
}

// ── API Key Generation ──

const API_KEY_PREFIX = 'kgt_';

export function generateApiKey(): { raw: string; hash: string; prefix: string } {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  const raw = API_KEY_PREFIX + toBase64url(bytes);
  const prefix = raw.slice(0, 12) + '...';
  return { raw, hash: '', prefix }; // hash is set after sha256
}

export async function hashApiKey(raw: string): Promise<string> {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(raw));
  return toHex(new Uint8Array(buf));
}

function toBase64url(buf: Uint8Array): string {
  return btoa(String.fromCharCode(...buf))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

function toHex(buf: Uint8Array): string {
  return Array.from(buf)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

// ── Encryption (AES-GCM for provider API keys at rest) ──

const IV_LENGTH = 12;

export async function encrypt(plaintext: string, keyHex: string): Promise<string> {
  const key = await importEncryptionKey(keyHex);
  const iv = crypto.getRandomValues(new Uint8Array(IV_LENGTH));
  const encoded = new TextEncoder().encode(plaintext);
  const ciphertext = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, encoded);
  // iv:ciphertext (both base64)
  return `${toBase64(iv)}:${toBase64(new Uint8Array(ciphertext))}`;
}

export async function decrypt(encrypted: string, keyHex: string): Promise<string> {
  const key = await importEncryptionKey(keyHex);
  const [ivB64, ciphertextB64] = encrypted.split(':');
  const iv = fromBase64(ivB64);
  const ciphertext = fromBase64(ciphertextB64);
  const plainBuf = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, ciphertext);
  return new TextDecoder().decode(plainBuf);
}

async function importEncryptionKey(keyHex: string): Promise<CryptoKey> {
  if (!keyHex || !keyHex.trim()) {
    throw new ConfigurationError('ENCRYPTION_KEY is not configured. Add it to backend/.dev.vars or Wrangler secrets.');
  }

  if (!/^[0-9a-fA-F]{64}$/.test(keyHex)) {
    throw new ConfigurationError('ENCRYPTION_KEY must be a 64-character hex string.');
  }

  const keyBytes = new Uint8Array(keyHex.match(/.{2}/g)!.map((b) => parseInt(b, 16)));
  return crypto.subtle.importKey('raw', keyBytes, 'AES-GCM', false, ['encrypt', 'decrypt']);
}
