import { z } from 'zod';

const optionalNullableString = z
  .string()
  .trim()
  .transform((val) => (val === '' ? null : val))
  .nullable()
  .optional();

export const createPatientSchema = z.object({
  therapist_id: z.number().int().positive().nullable().optional(),
  first_name: z
    .string()
    .trim()
    .min(1, 'El nombre es obligatorio'),
  last_name: z
    .string()
    .trim()
    .min(1, 'El apellido es obligatorio'),
  dob: optionalNullableString,
  phone: optionalNullableString,
  email: z
    .string()
    .trim()
    .transform((val) => (val === '' ? null : val))
    .pipe(z.string().email('El formato del correo electrónico no es válido').nullable())
    .nullable()
    .optional(),
  emergency_contact_name: optionalNullableString,
  emergency_contact_phone: optionalNullableString,
  medical_history: optionalNullableString,
});

export const updatePatientSchema = createPatientSchema.partial();

export const patientQuerySchema = z.object({
  search: z.string().trim().optional(),
  limit: z.coerce.number().int().positive().max(500).optional().default(50),
  offset: z.coerce.number().int().nonnegative().optional().default(0),
});

export const transferPatientSchema = z.object({
  therapist_id: z
    .number({ message: 'El ID del terapeuta es obligatorio' })
    .int('El ID del terapeuta debe ser un número entero')
    .positive('El ID del terapeuta debe ser positivo'),
});

export const sharePatientSchema = z.object({
  therapist_id: z
    .number({ message: 'El ID del terapeuta es obligatorio' })
    .int('El ID del terapeuta debe ser un número entero')
    .positive('El ID del terapeuta debe ser positivo'),
});

export type CreatePatientSchemaType = z.infer<typeof createPatientSchema>;
export type UpdatePatientSchemaType = z.infer<typeof updatePatientSchema>;
export type PatientQuerySchemaType = z.infer<typeof patientQuerySchema>;
export type TransferPatientSchemaType = z.infer<typeof transferPatientSchema>;
export type SharePatientSchemaType = z.infer<typeof sharePatientSchema>;
