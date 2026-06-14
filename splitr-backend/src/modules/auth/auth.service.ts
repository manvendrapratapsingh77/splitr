import bcrypt from 'bcrypt';
import * as jose from 'jose';
import { db } from '../../config/database.js';
import { env } from '../../config/env.js';
import { createModuleLogger } from '../../config/logger.js';
import type { RegisterInput, LoginInput } from './auth.schema.js';

const log = createModuleLogger('auth-service');

const SALT_ROUNDS = 12;
const ACCESS_TOKEN_EXPIRY = '15m';
const REFRESH_TOKEN_EXPIRY = '7d';

interface TokenPair {
  accessToken: string;
  refreshToken: string;
}

interface UserPayload {
  userId: string;
  email: string;
  displayName: string;
}

// ─── Token Generation ───

async function generateAccessToken(user: UserPayload): Promise<string> {
  const secret = new TextEncoder().encode(env.JWT_ACCESS_SECRET);
  return new jose.SignJWT({
    email: user.email,
    displayName: user.displayName,
  })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(user.userId)
    .setIssuedAt()
    .setExpirationTime(ACCESS_TOKEN_EXPIRY)
    .setIssuer('splitr-api')
    .sign(secret);
}

async function generateRefreshToken(user: UserPayload): Promise<string> {
  const secret = new TextEncoder().encode(env.JWT_REFRESH_SECRET);
  return new jose.SignJWT({
    email: user.email,
  })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(user.userId)
    .setIssuedAt()
    .setExpirationTime(REFRESH_TOKEN_EXPIRY)
    .setIssuer('splitr-api')
    .sign(secret);
}

async function generateTokenPair(user: UserPayload): Promise<TokenPair> {
  const [accessToken, refreshToken] = await Promise.all([
    generateAccessToken(user),
    generateRefreshToken(user),
  ]);
  return { accessToken, refreshToken };
}

// ─── Register ───

export async function register(input: RegisterInput): Promise<{ user: UserPayload; tokens: TokenPair }> {
  // Check if email already exists
  const existing = await db
    .selectFrom('users')
    .select('id')
    .where('email', '=', input.email)
    .where('deleted_at', 'is', null)
    .executeTakeFirst();

  if (existing) {
    const error = new Error('An account with this email already exists.');
    (error as NodeJS.ErrnoException).code = 'EMAIL_EXISTS';
    Object.assign(error, { statusCode: 409 });
    throw error;
  }

  const passwordHash = await bcrypt.hash(input.password, SALT_ROUNDS);

  const user = await db
    .insertInto('users')
    .values({
      email: input.email,
      display_name: input.displayName,
      password_hash: passwordHash,
    })
    .returning(['id', 'email', 'display_name'])
    .executeTakeFirstOrThrow();

  log.info({ userId: user.id, email: user.email }, 'User registered');

  const payload: UserPayload = {
    userId: user.id,
    email: user.email,
    displayName: user.display_name,
  };

  const tokens = await generateTokenPair(payload);

  // Audit log
  await db
    .insertInto('audit_log')
    .values({
      actor_id: user.id,
      entity_type: 'user',
      entity_id: user.id,
      action: 'CREATE',
      metadata: { source: 'registration' } as Record<string, unknown>,
    })
    .execute();

  return { user: payload, tokens };
}

// ─── Login ───

export async function login(input: LoginInput): Promise<{ user: UserPayload; tokens: TokenPair }> {
  const user = await db
    .selectFrom('users')
    .select(['id', 'email', 'display_name', 'password_hash'])
    .where('email', '=', input.email)
    .where('deleted_at', 'is', null)
    .executeTakeFirst();

  if (!user) {
    const error = new Error('Invalid email or password.');
    Object.assign(error, { statusCode: 401, code: 'INVALID_CREDENTIALS' });
    throw error;
  }

  const passwordValid = await bcrypt.compare(input.password, user.password_hash);
  if (!passwordValid) {
    log.warn({ email: input.email }, 'Failed login attempt');
    const error = new Error('Invalid email or password.');
    Object.assign(error, { statusCode: 401, code: 'INVALID_CREDENTIALS' });
    throw error;
  }

  const payload: UserPayload = {
    userId: user.id,
    email: user.email,
    displayName: user.display_name,
  };

  const tokens = await generateTokenPair(payload);

  log.info({ userId: user.id }, 'User logged in');

  return { user: payload, tokens };
}

// ─── Refresh ───

export async function refresh(refreshTokenValue: string): Promise<{ user: UserPayload; tokens: TokenPair }> {
  try {
    const secret = new TextEncoder().encode(env.JWT_REFRESH_SECRET);
    const { payload } = await jose.jwtVerify(refreshTokenValue, secret, {
      algorithms: ['HS256'],
      issuer: 'splitr-api',
    });

    if (!payload.sub) {
      throw new Error('Invalid refresh token: missing subject');
    }

    const user = await db
      .selectFrom('users')
      .select(['id', 'email', 'display_name'])
      .where('id', '=', payload.sub)
      .where('deleted_at', 'is', null)
      .executeTakeFirst();

    if (!user) {
      const error = new Error('User not found.');
      Object.assign(error, { statusCode: 401, code: 'USER_NOT_FOUND' });
      throw error;
    }

    const userPayload: UserPayload = {
      userId: user.id,
      email: user.email,
      displayName: user.display_name,
    };

    // Rotate: issue new token pair
    const tokens = await generateTokenPair(userPayload);

    log.debug({ userId: user.id }, 'Token refreshed');

    return { user: userPayload, tokens };
  } catch (error) {
    if (error instanceof jose.errors.JWTExpired) {
      const err = new Error('Refresh token has expired. Please log in again.');
      Object.assign(err, { statusCode: 401, code: 'REFRESH_EXPIRED' });
      throw err;
    }
    throw error;
  }
}

// ─── Cookie Helpers ───

export function getAccessCookieOptions() {
  const isProduction = env.NODE_ENV === 'production';
  return {
    httpOnly: true,
    secure: isProduction,
    sameSite: 'lax' as const,
    path: '/',
    maxAge: 15 * 60, // 15 minutes in seconds
  };
}

export function getRefreshCookieOptions() {
  const isProduction = env.NODE_ENV === 'production';
  return {
    httpOnly: true,
    secure: isProduction,
    sameSite: 'lax' as const,
    path: '/auth/refresh',
    maxAge: 7 * 24 * 60 * 60, // 7 days in seconds
  };
}

export function getClearCookieOptions() {
  return {
    httpOnly: true,
    secure: env.NODE_ENV === 'production',
    sameSite: 'lax' as const,
    path: '/',
    maxAge: 0,
  };
}
