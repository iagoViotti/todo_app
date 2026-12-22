import { z } from 'zod'

const isoDateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Expected YYYY-MM-DD date.')
const time24hSchema = z.string().regex(/^([01]\d|2[0-3]):([0-5]\d)$/, 'Expected HH:mm time.')
const nonEmptyIdSchema = z.string().trim().min(1)

export const createCategorySchema = z.object({
  name: z.string().trim().min(1).max(80),
  colorHex: z
    .string()
    .regex(/^#[0-9A-Fa-f]{6}$/)
    .optional(),
  icon: z.string().trim().min(1).max(40).optional()
})

export const updateCategorySchema = z.object({
  id: nonEmptyIdSchema,
  name: z.string().trim().min(1).max(80).optional(),
  colorHex: z
    .string()
    .regex(/^#[0-9A-Fa-f]{6}$/)
    .optional(),
  icon: z.string().trim().min(1).max(40).optional()
})

export const idParamSchema = nonEmptyIdSchema

const timeAllocationSchema = z.object({
  mode: z.enum(['NONE', 'FLEXIBLE_DURATION', 'FIXED_WINDOW']),
  estimatedMinutes: z.number().int().positive().nullable().optional(),
  startTime: time24hSchema.nullable().optional(),
  endTime: time24hSchema.nullable().optional()
})

const scheduleTypeSchema = z.enum(['SINGLE_DATE', 'DAILY'])
const scheduleConfigSchema = z.record(z.string(), z.unknown())

export const createTaskSchema = z.object({
  categoryId: nonEmptyIdSchema,
  title: z.string().trim().min(1).max(180),
  description: z.string().nullable().optional(),
  timeAllocation: timeAllocationSchema.optional(),
  scheduleType: scheduleTypeSchema,
  scheduleConfig: scheduleConfigSchema,
  subtaskTitles: z.array(z.string().trim().min(1).max(180)).optional(),
  reminderOffsets: z.array(z.number().int().nonnegative()).optional()
})

export const updateTaskSchema = z.object({
  id: nonEmptyIdSchema,
  categoryId: nonEmptyIdSchema.optional(),
  title: z.string().trim().min(1).max(180).optional(),
  description: z.string().nullable().optional(),
  timeAllocation: timeAllocationSchema.optional(),
  scheduleType: scheduleTypeSchema.optional(),
  scheduleConfig: scheduleConfigSchema.optional(),
  reminderOffsets: z.array(z.number().int().nonnegative()).optional()
})

export const addSubtaskSchema = z.object({
  taskId: nonEmptyIdSchema,
  title: z.string().trim().min(1).max(180)
})

export const removeSubtaskSchema = z.object({
  taskId: nonEmptyIdSchema,
  subtaskId: nonEmptyIdSchema
})

export const reorderSubtasksSchema = z.object({
  taskId: nonEmptyIdSchema,
  orderedIds: z.array(nonEmptyIdSchema)
})

export const toggleOccurrenceStatusSchema = z.object({
  taskId: nonEmptyIdSchema,
  referenceDate: isoDateSchema
})

export const toggleOccurrenceSubtaskSchema = z.object({
  taskId: nonEmptyIdSchema,
  subtaskId: nonEmptyIdSchema,
  referenceDate: isoDateSchema
})

export const getTodayAgendaSchema = z.object({
  today: isoDateSchema,
  categoryId: nonEmptyIdSchema.optional()
})

export const getCalendarRangeSchema = z.object({
  startDate: isoDateSchema,
  endDate: isoDateSchema,
  categoryId: nonEmptyIdSchema.optional()
})

export const toggleAutostartSchema = z.object({
  enabled: z.boolean()
})