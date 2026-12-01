import { z } from 'zod';

export const localeSchema = z.enum(['en', 'am']);

export const currencySchema = z.enum(['ETB', 'USD']);

export const paginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export const uuidParamSchema = z.object({
  id: z.string().uuid('Invalid resource identifier format'),
});

export const ethiopianPhoneSchema = z
  .string()
  .trim()
  .regex(/^(\+251|0)(9|7)\d{8}$/, 'Must be a valid Ethiopian phone number (e.g. +251911223344 or 0911223344)');

export type PaginationQuery = z.infer<typeof paginationQuerySchema>;
export type UuidParam = z.infer<typeof uuidParamSchema>;
