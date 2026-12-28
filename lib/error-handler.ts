/**
 * Safe Error Handler Utility
 *
 * This module provides type-safe error handling for API routes and server actions.
 * It prevents accidental exposure of sensitive error details to clients.
 *
 * Usage:
 *   import { handleError } from '@/lib/error-handler'
 *
 *   try {
 *     // ... do something
 *   } catch (error) {
 *     return handleError(error, 'Operation failed')
 *   }
 */

import { NextResponse } from 'next/server'
import { logger } from '@/lib/logger'

export interface ErrorResponse {
  error: string
  details?: any
}

/**
 * Determines if an error object is an Error instance
 */
function isError(error: unknown): error is Error {
  return error instanceof Error
}

/**
 * Sanitizes error for logging (includes full details)
 */
function sanitizeErrorForLogging(error: unknown): any {
  if (isError(error)) {
    return {
      name: error.name,
      message: error.message,
      stack: error.stack,
    }
  }
  return {
    value: error,
    type: typeof error,
  }
}

function databaseErrorText(error: unknown): string {
  if (!error || typeof error !== 'object') return String(error)
  const record = error as { code?: unknown; message?: unknown; details?: unknown; hint?: unknown }
  return [record.code, record.message, record.details, record.hint, String(error)]
    .filter(Boolean)
    .join(' ')
    .toLowerCase()
}

/**
 * Sanitizes error for client response (excludes sensitive details)
 * Development: includes error.message
 * Production: generic error message only
 */
function sanitizeErrorForResponse(error: unknown, isDevelopment: boolean = false): string {
  // Never expose stack traces or internal details to clients
  if (isDevelopment && isError(error)) {
    return error.message
  }
  return 'An error occurred processing your request'
}

/**
 * Type-safe error handler for API routes and server actions
 *
 * @param error - The error object to handle
 * @param defaultMessage - Default message to return to client
 * @param isDevelopment - Whether to include error details in response
 * @returns Sanitized error response
 */
export function handleError(
  error: unknown,
  defaultMessage: string = 'An error occurred',
  isDevelopment: boolean = process.env.NODE_ENV === 'development'
): ErrorResponse {
  // Log full error details for debugging (server-side only)
  logger.error({ err: sanitizeErrorForLogging(error) }, defaultMessage)

  // Return sanitized error to client
  return {
    error: sanitizeErrorForResponse(error, isDevelopment) || defaultMessage,
  }
}

/**
 * Creates a NextResponse error with proper error handling
 */
export function nextErrorResponse(
  error: unknown,
  defaultMessage: string = 'An error occurred',
  statusCode: number = 500,
  isDevelopment: boolean = process.env.NODE_ENV === 'development'
): NextResponse<ErrorResponse> {
  const response = handleError(error, defaultMessage, isDevelopment)
  return NextResponse.json(response, { status: statusCode })
}

/**
 * Maps an error thrown by a Convex function (via `fetchQuery`/`fetchMutation`)
 * to a client-safe NextResponse.
 *
 * The Convex client surfaces the server-side throw as
 * `"[Request ID: ...] ...\\nUncaught Error: <text>"`. The fixed strings our
 * own mutations throw ("Shelf not found", "Authentication required", …) are
 * safe to echo back with the right status code; anything else falls through to
 * {@link nextErrorResponse}, which sanitizes it.
 */
export function convexErrorResponse(
  error: unknown,
  defaultMessage: string = 'Operation failed',
  statusCode: number = 500
): NextResponse<ErrorResponse> {
  const raw = error instanceof Error ? error.message : String(error)
  const thrown = raw.includes('Uncaught Error:')
    ? (raw.split('Uncaught Error:')[1]?.split('\n')[0]?.trim() || raw)
    : raw

  if (thrown.includes('Authentication required')) {
    return NextResponse.json({ error: 'Authentication required' }, { status: 401 })
  }
  if (thrown.includes('Cannot delete default shelf')) {
    return NextResponse.json({ error: thrown }, { status: 400 })
  }
  if (thrown.toLowerCase().includes('not found')) {
    return NextResponse.json({ error: thrown }, { status: 404 })
  }
  if (thrown.toLowerCase().includes('already')) {
    return NextResponse.json({ error: thrown }, { status: 400 })
  }
  return nextErrorResponse(error, defaultMessage, statusCode)
}

/**
 * Type-safe database error handler
 * Checks for common database errors and returns appropriate status codes
 */
export function handleDatabaseError(
  error: unknown,
  defaultMessage: string = 'Database operation failed'
): { message: string; statusCode: number } {
  // Log the error
  logger.error({ err: sanitizeErrorForLogging(error) }, defaultMessage)

  // Check for specific database error patterns. Supabase returns structured
  // PostgREST errors, so code/message/details must be inspected, not only String(error).
  const errorString = databaseErrorText(error)

  // Permission errors, including PostgreSQL RLS violations
  if (
    errorString.includes('42501') ||
    errorString.includes('permission') ||
    errorString.includes('denied') ||
    errorString.includes('row-level security')
  ) {
    return { message: 'You do not have permission to perform this action', statusCode: 403 }
  }

  // Foreign key constraint violations
  if (errorString.includes('foreign key') || errorString.includes('violates')) {
    return { message: 'Invalid reference provided', statusCode: 400 }
  }

  // Duplicate key/unique constraint violations
  if (errorString.includes('duplicate') || errorString.includes('unique')) {
    return { message: 'This record already exists', statusCode: 409 }
  }

  // Not found errors
  if (errorString.includes('not found') || errorString.includes('no rows')) {
    return { message: 'Record not found', statusCode: 404 }
  }

  // Generic database error
  return { message: defaultMessage, statusCode: 500 }
}

/**
 * Type-safe validation error handler
 */
export function handleValidationError(
  errors: any,
  defaultMessage: string = 'Validation failed'
): ErrorResponse {
  logger.error({ err: { errors } }, defaultMessage)

  return {
    error: defaultMessage,
    // Only include field-level errors, not internal details
    details:
      errors && typeof errors === 'object' && 'fieldErrors' in errors
        ? errors.fieldErrors
        : undefined,
  }
}

/**
 * Type-safe authentication error response
 */
export function unauthorizedError(): ErrorResponse {
  return {
    error: 'Authentication required',
  }
}

/**
 * Type-safe permission error response
 */
export function forbiddenError(message?: string): ErrorResponse {
  return {
    error: message || 'You do not have permission to perform this action',
  }
}

/**
 * Type-safe bad request error response
 */
export function badRequestError(message: string): ErrorResponse {
  return {
    error: message,
  }
}

/**
 * Type-safe not found error response
 */
export function notFoundError(resource: string = 'Resource'): ErrorResponse {
  return {
    error: `${resource} not found`,
  }
}
