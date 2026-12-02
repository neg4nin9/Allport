import { z } from 'zod';

export const uploadFileFormSchema = z.object({
  patient_id: z.coerce
    .number()
    .int('patient_id debe ser un entero')
    .positive('patient_id debe ser mayor a 0'),
});

export const fileQuerySchema = z.object({
  patient_id: z.coerce.number().int().positive().optional(),
  search: z.string().trim().optional(),
  limit: z.coerce.number().int().positive().max(100).optional().default(50),
  offset: z.coerce.number().int().nonnegative().optional().default(0),
});

export type UploadFileFormSchemaType = z.infer<typeof uploadFileFormSchema>;
export type FileQuerySchemaType = z.infer<typeof fileQuerySchema>;
