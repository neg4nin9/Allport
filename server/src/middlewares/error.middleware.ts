import { Request, Response, NextFunction } from 'express';
import { ZodError } from 'zod';

export interface AppError extends Error {
  statusCode?: number;
  status?: number;
  isOperational?: boolean;
}

/**
 * Global 404 Handler for undefined API routes.
 */
export const notFoundHandler = (req: Request, res: Response): void => {
  res.status(404).json({
    error: 'Not Found',
    message: `Ruta no encontrada: ${req.method} ${req.originalUrl}`,
  });
};

/**
 * Centralized Global Error Handler.
 * Masks internal server errors and stack traces in production environment.
 */
export const globalErrorHandler = (
  err: any,
  req: Request,
  res: Response,
  _next: NextFunction
): void => {
  const isProduction = process.env.NODE_ENV === 'production';
  const statusCode = err.statusCode || err.status || 500;

  // Log error securely
  console.error(`[GlobalErrorHandler] [${new Date().toISOString()}] ${req.method} ${req.originalUrl} - Status: ${statusCode}:`, err);

  // Handle Zod validation errors
  if (err instanceof ZodError) {
    res.status(400).json({
      error: 'Validation Error',
      message: 'Los datos proporcionados no cumplen con el formato requerido',
      details: err.issues,
    });
    return;
  }

  // Handle SyntaxError (e.g. malformed JSON in request body)
  if (err instanceof SyntaxError && 'body' in err) {
    res.status(400).json({
      error: 'Bad Request',
      message: 'El cuerpo de la solicitud contiene formato JSON inválido',
    });
    return;
  }

  // Generic 500 or uncaught errors
  const clientMessage = isProduction && statusCode === 500
    ? 'Ocurrió un error interno en el servidor. Por favor contacte al administrador.'
    : err.message || 'Error interno del servidor';

  res.status(statusCode).json({
    error: statusCode >= 500 ? 'Internal Server Error' : (err.name || 'Error'),
    message: clientMessage,
    ...(!isProduction && { stack: err.stack }),
  });
};
