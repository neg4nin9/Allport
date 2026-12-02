import { z } from 'zod';

export const userRoleEnum = z.enum(['admin', 'therapist', 'assistant']);

const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .email('El formato del correo electrónico no es válido');

const passwordSchema = z
  .string()
  .min(8, 'La contraseña debe tener al menos 8 caracteres')
  .regex(/[A-Z]/, 'La contraseña debe contener al menos una letra mayúscula')
  .regex(/[0-9]/, 'La contraseña debe contener al menos un número');

const fullNameSchema = z
  .string()
  .trim()
  .min(2, 'El nombre completo debe tener al menos 2 caracteres')
  .max(100, 'El nombre completo no puede exceder los 100 caracteres');

export const createUserSchema = z.object({
  email: emailSchema,
  password: passwordSchema,
  full_name: fullNameSchema,
  role: userRoleEnum,
  tutor_id: z.number().int().positive().nullable().optional(),
});

export const updateUserSchema = z
  .object({
    email: emailSchema.optional(),
    full_name: fullNameSchema.optional(),
    role: userRoleEnum.optional(),
    tutor_id: z.number().int().positive().nullable().optional(),
  })
  .refine(
    (data) =>
      data.email !== undefined ||
      data.full_name !== undefined ||
      data.role !== undefined ||
      data.tutor_id !== undefined,
    {
      message: 'Debe proporcionar al menos un campo para actualizar',
    }
  );

export const changePasswordSchema = z
  .object({
    current_password: z
      .string()
      .min(1, 'La contraseña actual es obligatoria'),
    new_password: passwordSchema,
    confirm_password: z
      .string()
      .min(1, 'La confirmación de la contraseña es obligatoria'),
  })
  .refine((data) => data.new_password === data.confirm_password, {
    message: 'Las contraseñas no coinciden',
    path: ['confirm_password'],
  });

export type CreateUserInput = z.infer<typeof createUserSchema>;
export type UpdateUserInput = z.infer<typeof updateUserSchema>;
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;
