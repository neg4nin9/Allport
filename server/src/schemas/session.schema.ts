import { z } from 'zod';

const optionalNullableString = z
  .string()
  .trim()
  .transform((val) => (val === '' ? null : val))
  .nullable()
  .optional();

export const createSessionSchema = z.object({
  patient_id: z
    .number()
    .int()
    .positive('El ID del paciente es obligatorio'),
  therapist_id: z
    .number()
    .int()
    .positive('El ID del terapeuta es obligatorio')
    .optional(),
  session_date: z
    .string()
    .trim()
    .min(1, 'La fecha de sesión es obligatoria')
    .optional(),
  subjective: optionalNullableString,
  objective: optionalNullableString,
  assessment: optionalNullableString,
  plan: optionalNullableString,
  general_notes: optionalNullableString,
});

export const updateSessionSchema = z.object({
  session_date: z.string().trim().min(1).optional(),
  subjective: optionalNullableString,
  objective: optionalNullableString,
  assessment: optionalNullableString,
  plan: optionalNullableString,
  general_notes: optionalNullableString,
});

export const sessionQuerySchema = z.object({
  patient_id: z.coerce.number().int().positive().optional(),
  therapist_id: z.coerce.number().int().positive().optional(),
  from_date: z.string().trim().optional(),
  to_date: z.string().trim().optional(),
  limit: z.coerce.number().int().positive().max(100).optional().default(50),
  offset: z.coerce.number().int().nonnegative().optional().default(0),
});

export type CreateSessionSchemaType = z.infer<typeof createSessionSchema>;
export type UpdateSessionSchemaType = z.infer<typeof updateSessionSchema>;
export type SessionQuerySchemaType = z.infer<typeof sessionQuerySchema>;
