import { z } from 'zod';

const optionalNullableString = z
  .string()
  .trim()
  .transform((val) => (val === '' ? null : val))
  .nullable()
  .optional();

export const appointmentStatusEnum = z.enum([
  'pending',
  'confirmed',
  'completed',
  'cancelled',
  'no_show',
]);

export const createAppointmentSchema = z
  .object({
    patient_id: z
      .number()
      .int()
      .positive('El ID del paciente es obligatorio'),
    therapist_id: z
      .number()
      .int()
      .positive('El ID del terapeuta debe ser un entero positivo')
      .optional(),
    title: z
      .string()
      .trim()
      .min(1, 'El título de la cita es obligatorio'),
    start_datetime: z
      .string()
      .trim()
      .min(1, 'La fecha y hora de inicio es obligatoria')
      .refine((val) => !isNaN(Date.parse(val)), {
        message: 'Fecha y hora de inicio inválida',
      }),
    end_datetime: z
      .string()
      .trim()
      .min(1, 'La fecha y hora de fin es obligatoria')
      .refine((val) => !isNaN(Date.parse(val)), {
        message: 'Fecha y hora de fin inválida',
      }),
    status: appointmentStatusEnum.optional().default('confirmed'),
    type_color: z
      .string()
      .trim()
      .regex(/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/, 'Color hexadecimal inválido (ej: #3B82F6)')
      .optional()
      .default('#3B82F6'),
    notes: optionalNullableString,
  })
  .refine(
    (data) => new Date(data.end_datetime).getTime() >= new Date(data.start_datetime).getTime(),
    {
      message: 'La fecha y hora de fin debe ser posterior o igual a la de inicio',
      path: ['end_datetime'],
    }
  );

export const updateAppointmentSchema = z
  .object({
    patient_id: z.number().int().positive('ID de paciente inválido').optional(),
    therapist_id: z.number().int().positive('ID de terapeuta inválido').optional(),
    title: z.string().trim().min(1, 'El título no puede estar vacío').optional(),
    start_datetime: z
      .string()
      .trim()
      .refine((val) => !isNaN(Date.parse(val)), {
        message: 'Fecha y hora de inicio inválida',
      })
      .optional(),
    end_datetime: z
      .string()
      .trim()
      .refine((val) => !isNaN(Date.parse(val)), {
        message: 'Fecha y hora de fin inválida',
      })
      .optional(),
    status: appointmentStatusEnum.optional(),
    type_color: z
      .string()
      .trim()
      .regex(/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/, 'Color hexadecimal inválido (ej: #3B82F6)')
      .optional()
      .nullable(),
    notes: optionalNullableString,
  })
  .refine(
    (data) => {
      if (data.start_datetime && data.end_datetime) {
        return new Date(data.end_datetime).getTime() >= new Date(data.start_datetime).getTime();
      }
      return true;
    },
    {
      message: 'La fecha y hora de fin debe ser posterior o igual a la de inicio',
      path: ['end_datetime'],
    }
  );

export const updateAppointmentStatusSchema = z.object({
  status: appointmentStatusEnum,
});

export const appointmentQuerySchema = z
  .object({
    patient_id: z.coerce.number().int().positive().optional(),
    patientId: z.coerce.number().int().positive().optional(),
    therapist_id: z.coerce.number().int().positive().optional(),
    therapistId: z.coerce.number().int().positive().optional(),
    status: appointmentStatusEnum.optional(),
    startDate: z.string().trim().optional(),
    start_date: z.string().trim().optional(),
    from_date: z.string().trim().optional(),
    endDate: z.string().trim().optional(),
    end_date: z.string().trim().optional(),
    to_date: z.string().trim().optional(),
    limit: z.coerce.number().int().positive().max(500).optional().default(100),
    offset: z.coerce.number().int().nonnegative().optional().default(0),
  })
  .transform((data) => ({
    patient_id: data.patient_id ?? data.patientId,
    therapist_id: data.therapist_id ?? data.therapistId,
    status: data.status,
    startDate: data.startDate ?? data.start_date ?? data.from_date,
    endDate: data.endDate ?? data.end_date ?? data.to_date,
    limit: data.limit,
    offset: data.offset,
  }));

export type CreateAppointmentSchemaType = z.infer<typeof createAppointmentSchema>;
export type UpdateAppointmentSchemaType = z.infer<typeof updateAppointmentSchema>;
export type UpdateAppointmentStatusSchemaType = z.infer<typeof updateAppointmentStatusSchema>;
export type AppointmentQuerySchemaType = z.infer<typeof appointmentQuerySchema>;
