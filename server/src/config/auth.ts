import { CookieOptions } from 'express';
import dotenv from 'dotenv';

dotenv.config();

const isProduction = process.env.NODE_ENV === 'production';
const envSecret = process.env.JWT_SECRET;

if (isProduction && (!envSecret || envSecret === 'allport-jwt-secret-key-development-2026' || envSecret.length < 32)) {
  throw new Error(
    'FATAL SECURITY CONFIGURATION: En entorno de producción (NODE_ENV=production), la variable JWT_SECRET debe estar configurada obligatoriamente con al menos 32 caracteres.'
  );
}

export const JWT_SECRET: string = envSecret || 'allport-jwt-secret-key-development-2026';
export const JWT_EXPIRES_IN: string = process.env.JWT_EXPIRES_IN || '24h';
export const COOKIE_NAME: string = process.env.COOKIE_NAME || 'allport_token';

export const getAuthCookieOptions = (): CookieOptions => {
  return {
    httpOnly: true,
    secure: isProduction,
    sameSite: isProduction ? 'strict' : 'lax',
    maxAge: 24 * 60 * 60 * 1000, // 24 hours
    path: '/',
  };
};
