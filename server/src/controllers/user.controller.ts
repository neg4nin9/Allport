import { Request, Response } from 'express';
import { ZodError, ZodIssue } from 'zod';
import { UserService } from '../services/user.service';
import {
  createUserSchema,
  updateUserSchema,
  changePasswordSchema,
} from '../schemas/user.schema';

const STATUS_ERROR_LABELS: Record<number, string> = {
  400: 'Bad Request',
  404: 'Not Found',
  409: 'Conflict',
};

/**
 * Parses and validates a positive integer route parameter ID.
 */
function parsePositiveId(rawId: string | undefined): number | null {
  if (!rawId || !/^\d+$/.test(rawId)) {
    return null;
  }
  const id = Number(rawId);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

/**
 * Sends a standardized 400 validation error response from Zod issues.
 */
function sendValidationError(
  res: Response,
  message: string,
  issues: ZodIssue[]
): void {
  res.status(400).json({
    error: 'Bad Request',
    message,
    details: issues,
  });
}

export class UserController {
  /**
   * Maps known domain/validation errors to HTTP status responses or falls back to 500.
   */
  private static handleError(
    res: Response,
    error: unknown,
    context: string,
    fallbackMessage: string
  ): void {
    if (error instanceof ZodError) {
      sendValidationError(res, 'Error de validación', error.issues);
      return;
    }

    const statusCode =
      typeof error === 'object' &&
      error !== null &&
      'statusCode' in error &&
      typeof (error as { statusCode: unknown }).statusCode === 'number'
        ? (error as { statusCode: number }).statusCode
        : null;

    if (statusCode !== null) {
      res.status(statusCode).json({
        error: STATUS_ERROR_LABELS[statusCode] ?? 'Error',
        message: error instanceof Error ? error.message : fallbackMessage,
      });
      return;
    }

    console.error(`[UserController.${context}] Error:`, error);
    res.status(500).json({
      error: 'Internal Server Error',
      message: fallbackMessage,
    });
  }

  /**
   * GET /api/users
   * List all users without password hashes.
   */
  public static async getAll(_req: Request, res: Response): Promise<void> {
    try {
      const users = UserService.getAllUsers();
      res.status(200).json(users);
    } catch (error) {
      UserController.handleError(
        res,
        error,
        'getAll',
        'Ocurrió un error al obtener los usuarios'
      );
    }
  }

  /**
   * GET /api/users/:id
   * Get a single user by ID.
   */
  public static async getById(req: Request, res: Response): Promise<void> {
    try {
      const id = parsePositiveId(req.params.id);
      if (id === null) {
        res.status(400).json({
          error: 'Bad Request',
          message: 'ID de usuario inválido',
        });
        return;
      }

      const user = UserService.getUserById(id);
      if (!user) {
        res.status(404).json({
          error: 'Not Found',
          message: `Usuario con ID ${id} no encontrado`,
        });
        return;
      }

      res.status(200).json(user);
    } catch (error) {
      UserController.handleError(
        res,
        error,
        'getById',
        'Ocurrió un error al obtener el usuario'
      );
    }
  }

  /**
   * POST /api/users
   * Create a new user with Zod input validation.
   */
  public static async create(req: Request, res: Response): Promise<void> {
    try {
      const parseResult = createUserSchema.safeParse(req.body);
      if (!parseResult.success) {
        sendValidationError(
          res,
          'Error de validación para los datos del usuario',
          parseResult.error.issues
        );
        return;
      }

      const newUser = UserService.createUser(parseResult.data);
      res.status(201).json(newUser);
    } catch (error) {
      UserController.handleError(
        res,
        error,
        'create',
        'Ocurrió un error al crear el usuario'
      );
    }
  }

  /**
   * PUT /api/users/:id
   * Update an existing user with Zod input validation.
   */
  public static async update(req: Request, res: Response): Promise<void> {
    try {
      const id = parsePositiveId(req.params.id);
      if (id === null) {
        res.status(400).json({
          error: 'Bad Request',
          message: 'ID de usuario inválido',
        });
        return;
      }

      const parseResult = updateUserSchema.safeParse(req.body);
      if (!parseResult.success) {
        sendValidationError(
          res,
          'Error de validación para actualizar el usuario',
          parseResult.error.issues
        );
        return;
      }

      const updated = UserService.updateUser(id, parseResult.data);
      if (!updated) {
        res.status(404).json({
          error: 'Not Found',
          message: `Usuario con ID ${id} no encontrado`,
        });
        return;
      }

      res.status(200).json(updated);
    } catch (error) {
      UserController.handleError(
        res,
        error,
        'update',
        'Ocurrió un error al actualizar el usuario'
      );
    }
  }

  /**
   * PUT /api/users/:id/password
   * Change a user's password with Zod input validation.
   */
  public static async changePassword(req: Request, res: Response): Promise<void> {
    try {
      const id = parsePositiveId(req.params.id);
      if (id === null) {
        res.status(400).json({
          error: 'Bad Request',
          message: 'ID de usuario inválido',
        });
        return;
      }

      const parseResult = changePasswordSchema.safeParse(req.body);
      if (!parseResult.success) {
        sendValidationError(
          res,
          'Error de validación para el cambio de contraseña',
          parseResult.error.issues
        );
        return;
      }

      UserService.changePassword(id, parseResult.data);
      res.status(200).json({
        message: 'Contraseña actualizada correctamente',
      });
    } catch (error) {
      UserController.handleError(
        res,
        error,
        'changePassword',
        'Ocurrió un error al cambiar la contraseña'
      );
    }
  }

  /**
   * DELETE /api/users/:id
   * Delete a user by ID (prevents self-deletion via requestingUserId).
   */
  public static async remove(req: Request, res: Response): Promise<void> {
    try {
      const id = parsePositiveId(req.params.id);
      if (id === null) {
        res.status(400).json({
          error: 'Bad Request',
          message: 'ID de usuario inválido',
        });
        return;
      }

      const requestingUserId = req.user!.id;
      UserService.deleteUser(id, requestingUserId);

      res.status(200).json({
        message: 'Usuario eliminado correctamente',
        id,
      });
    } catch (error) {
      UserController.handleError(
        res,
        error,
        'remove',
        'Ocurrió un error al eliminar el usuario'
      );
    }
  }
}
