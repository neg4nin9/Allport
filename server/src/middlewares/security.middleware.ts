import { Request, Response, NextFunction } from 'express';

/**
 * Hardening HTTP security headers (Helmet-equivalent without third-party dependency).
 */
export const securityHeaders = (_req: Request, res: Response, next: NextFunction): void => {
  // Remove Express fingerprinting
  res.removeHeader('X-Powered-By');

  // Defense against MIME-type confusion
  res.setHeader('X-Content-Type-Options', 'nosniff');

  // Prevent clickjacking
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');

  // Disable legacy buggy XSS filters that create new vulnerabilities
  res.setHeader('X-XSS-Protection', '0');

  // Control referrer information leakage
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');

  // Content security policy base for API
  res.setHeader('X-Permitted-Cross-Domain-Policies', 'none');

  // Enforce HTTPS HSTS in production
  if (process.env.NODE_ENV === 'production') {
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  }

  next();
};

interface RateLimitStore {
  [ip: string]: { count: number; resetTime: number };
}

/**
 * Zero-dependency in-memory Sliding Window Rate Limiter.
 */
export const createRateLimiter = (options: {
  windowMs: number;
  maxRequests: number;
  message: string;
}) => {
  const store: RateLimitStore = {};

  // Background pruning every 5 minutes to avoid memory leaks
  setInterval(() => {
    const now = Date.now();
    for (const ip in store) {
      if (store[ip].resetTime <= now) {
        delete store[ip];
      }
    }
  }, 5 * 60 * 1000).unref();

  return (req: Request, res: Response, next: NextFunction): void => {
    // Determine client IP (considering reverse proxy X-Forwarded-For)
    const ip =
      (req.headers['x-forwarded-for'] as string)?.split(',')[0].trim() ||
      req.socket.remoteAddress ||
      'unknown-ip';

    const now = Date.now();
    const entry = store[ip];

    if (!entry || entry.resetTime <= now) {
      store[ip] = {
        count: 1,
        resetTime: now + options.windowMs,
      };
      res.setHeader('RateLimit-Limit', options.maxRequests);
      res.setHeader('RateLimit-Remaining', options.maxRequests - 1);
      res.setHeader('RateLimit-Reset', Math.ceil((now + options.windowMs) / 1000));
      return next();
    }

    if (entry.count >= options.maxRequests) {
      const retryAfterSeconds = Math.max(1, Math.ceil((entry.resetTime - now) / 1000));
      res.setHeader('Retry-After', retryAfterSeconds);
      res.setHeader('RateLimit-Limit', options.maxRequests);
      res.setHeader('RateLimit-Remaining', 0);
      res.setHeader('RateLimit-Reset', Math.ceil(entry.resetTime / 1000));

      res.status(429).json({
        error: 'Too Many Requests',
        message: options.message,
        retryAfter: retryAfterSeconds,
      });
      return;
    }

    entry.count++;
    res.setHeader('RateLimit-Limit', options.maxRequests);
    res.setHeader('RateLimit-Remaining', options.maxRequests - entry.count);
    res.setHeader('RateLimit-Reset', Math.ceil(entry.resetTime / 1000));
    next();
  };
};

// Rate limiter for authentication attempts (10 requests per 15 minutes)
export const authRateLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  maxRequests: Number(process.env.RATE_LIMIT_MAX_AUTH) || 10,
  message: 'Demasiados intentos de acceso fallidos. Por seguridad, intente de nuevo en 15 minutos.',
});

// Rate limiter for POST /api/auth/login (10 attempts per IP in a 15-minute window)
export const loginRateLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  maxRequests: 10,
  message: 'Demasiados intentos. Intenta de nuevo en 15 minutos.',
});

// General API rate limiter (300 requests per 15 minutes)
export const apiRateLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  maxRequests: Number(process.env.RATE_LIMIT_MAX_GENERAL) || 300,
  message: 'Ha excedido el límite de solicitudes permitidas. Por favor, espere antes de continuar.',
});
