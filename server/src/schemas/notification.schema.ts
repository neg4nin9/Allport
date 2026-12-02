import { z } from 'zod';

const notificationTypeSchema = z
  .string()
  .trim()
  .min(1, 'El tipo de notificación no puede estar vacío')
  .max(50, 'El tipo de notificación no puede exceder 50 caracteres');

const titleSchema = z
  .string()
  .trim()
  .min(1, 'El título es obligatorio')
  .max(200, 'El título no puede exceder 200 caracteres');

const messageSchema = z
  .string()
  .trim()
  .max(2000, 'El mensaje no puede exceder 2000 caracteres')
  .nullable();

const remindAtSchema = z
  .string()
  .trim()
  .min(1, 'La fecha del recordatorio es obligatoria')
  .refine((value) => !Number.isNaN(Date.parse(value)), {
    message: 'remind_at debe ser una fecha ISO 8601 válida',
  });

const leadDaysSchema = z
  .number()
  .int('lead_days debe ser un número entero')
  .min(0, 'lead_days no puede ser negativo')
  .max(365, 'lead_days no puede exceder 365 días');

const booleanish = z.preprocess((value) => {
  if (typeof value === 'string') {
    const normalized = value.trim().toLowerCase();
    if (normalized === 'true' || normalized === '1') return true;
    if (normalized === 'false' || normalized === '0') return false;
    return value;
  }
  return value;
}, z.boolean());

export const createNotificationSchema = z.object({
  type: notificationTypeSchema.optional().default('reminder'),
  recipient_id: z.coerce
    .number()
    .int('recipient_id debe ser un número entero')
    .positive('recipient_id debe ser mayor a 0'),
  title: titleSchema,
  message: messageSchema.optional(),
  remind_at: remindAtSchema,
  lead_days: z.coerce.number().pipe(leadDaysSchema).optional().default(3),
});

export const updateNotificationSchema = z
  .object({
    title: titleSchema.optional(),
    message: messageSchema.optional(),
    remind_at: remindAtSchema.optional(),
    lead_days: z.coerce.number().pipe(leadDaysSchema).optional(),
    is_read: z.boolean().optional(),
  })
  .refine(
    (data) =>
      data.title !== undefined ||
      data.message !== undefined ||
      data.remind_at !== undefined ||
      data.lead_days !== undefined ||
      data.is_read !== undefined,
    { message: 'Debe proporcionar al menos un campo para actualizar' }
  );

export const notificationQuerySchema = z.object({
  type: notificationTypeSchema.optional(),
  scope: z.enum(['received', 'sent', 'all']).optional().default('all'),
  daysAhead: z.coerce.number().int().positive().max(3650).optional(),
  unreadOnly: booleanish.optional(),
  limit: z.coerce.number().int().positive().max(200).optional().default(100),
  offset: z.coerce.number().int().nonnegative().optional().default(0),
});

export type CreateNotificationSchemaType = z.infer<typeof createNotificationSchema>;
export type UpdateNotificationSchemaType = z.infer<typeof updateNotificationSchema>;
export type NotificationQuerySchemaType = z.infer<typeof notificationQuerySchema>;
