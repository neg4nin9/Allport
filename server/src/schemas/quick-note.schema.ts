import { z } from 'zod';

export const createQuickNoteSchema = z.object({
  patient_id: z.coerce
    .number()
    .int('patient_id debe ser un número entero')
    .positive('patient_id debe ser mayor a 0'),
  content: z
    .string()
    .trim()
    .min(1, 'El contenido de la nota no puede estar vacío'),
  category_tag: z
    .string()
    .trim()
    .max(50, 'El tag de categoría no puede exceder 50 caracteres')
    .optional()
    .default('general'),
});

export const updateQuickNoteSchema = z.object({
  content: z
    .string()
    .trim()
    .min(1, 'El contenido de la nota no puede estar vacío')
    .optional(),
  category_tag: z
    .string()
    .trim()
    .max(50, 'El tag de categoría no puede exceder 50 caracteres')
    .optional(),
});

export const quickNoteQuerySchema = z.object({
  patient_id: z.coerce.number().int().positive().optional(),
  category_tag: z.string().trim().optional(),
  search: z.string().trim().optional(),
  limit: z.coerce.number().int().positive().max(100).optional().default(50),
  offset: z.coerce.number().int().nonnegative().optional().default(0),
});

export type CreateQuickNoteSchemaType = z.infer<typeof createQuickNoteSchema>;
export type UpdateQuickNoteSchemaType = z.infer<typeof updateQuickNoteSchema>;
export type QuickNoteQuerySchemaType = z.infer<typeof quickNoteQuerySchema>;
