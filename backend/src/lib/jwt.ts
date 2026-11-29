import { SignJWT, jwtVerify } from 'jose';
import { ConfigurationError } from './errors';

interface JWTPayload {
  sub: string;
  role: 'user' | 'admin';
  planId: string;
}

const ACCESS_TOKEN_EXPIRY = '15m';
const REFRESH_TOKEN_EXPIRY = '7d';

function getSecretKey(secret: string): Uint8Array {
  if (!secret || !secret.trim()) {
    throw new ConfigurationError('JWT_SECRET is not configured. Add it to backend/.dev.vars or Wrangler secrets.');
  }

  return new TextEncoder().encode(secret);
}

export async function signAccessToken(payload: JWTPayload, secret: string): Promise<string> {
  return new SignJWT({ role: payload.role, planId: payload.planId })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(payload.sub)
    .setIssuedAt()
    .setExpirationTime(ACCESS_TOKEN_EXPIRY)
    .setIssuer('kimchigoose-translator')
    .sign(getSecretKey(secret));
}

export async function signRefreshToken(userId: string, secret: string): Promise<string> {
  return new SignJWT({})
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(userId)
    .setIssuedAt()
    .setExpirationTime(REFRESH_TOKEN_EXPIRY)
    .setJti(crypto.randomUUID())
    .setIssuer('kimchigoose-translator')
    .sign(getSecretKey(secret));
}

export async function verifyAccessToken(token: string, secret: string): Promise<JWTPayload> {
  const { payload } = await jwtVerify(token, getSecretKey(secret), {
    issuer: 'kimchigoose-translator',
  });

  return {
    sub: payload.sub!,
    role: payload.role as 'user' | 'admin',
    planId: payload.planId as string,
  };
}

export async function verifyRefreshToken(token: string, secret: string): Promise<{ sub: string; jti: string }> {
  const { payload } = await jwtVerify(token, getSecretKey(secret), {
    issuer: 'kimchigoose-translator',
  });

  return {
    sub: payload.sub!,
    jti: payload.jti!,
  };
}
