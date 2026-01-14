/**
 * Input Validation Utilities
 * Provides validation functions for user inputs
 */

import { VALIDATION, ERROR_MESSAGES } from './constants';

export interface ValidationResult {
  valid: boolean;
  error?: string;
}

/**
 * Validate email format
 */
export function validateEmail(email: string): ValidationResult {
  if (!email || email.trim().length === 0) {
    return { valid: false, error: 'Email is required' };
  }

  if (email.length > VALIDATION.MAX_EMAIL_LENGTH) {
    return { valid: false, error: `Email must be less than ${VALIDATION.MAX_EMAIL_LENGTH} characters` };
  }

  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(email)) {
    return { valid: false, error: 'Invalid email format' };
  }

  return { valid: true };
}

/**
 * Validate password
 */
export function validatePassword(password: string): ValidationResult {
  if (!password || password.length === 0) {
    return { valid: false, error: 'Password is required' };
  }

  if (password.length < VALIDATION.MIN_PASSWORD_LENGTH) {
    return { valid: false, error: `Password must be at least ${VALIDATION.MIN_PASSWORD_LENGTH} characters` };
  }

  return { valid: true };
}

/**
 * Validate name
 */
export function validateName(name: string): ValidationResult {
  if (!name || name.trim().length === 0) {
    return { valid: false, error: 'Name is required' };
  }

  if (name.length > VALIDATION.MAX_NAME_LENGTH) {
    return { valid: false, error: `Name must be less than ${VALIDATION.MAX_NAME_LENGTH} characters` };
  }

  return { valid: true };
}

/**
 * Validate performance score
 */
export function validatePerformanceScore(score: number): ValidationResult {
  if (typeof score !== 'number' || !Number.isFinite(score)) {
    return { valid: false, error: 'Performance score must be a number' };
  }

  if (score < VALIDATION.MIN_PERFORMANCE_SCORE || score > VALIDATION.MAX_PERFORMANCE_SCORE) {
    return { 
      valid: false, 
      error: `Performance score must be between ${VALIDATION.MIN_PERFORMANCE_SCORE} and ${VALIDATION.MAX_PERFORMANCE_SCORE}` 
    };
  }

  return { valid: true };
}

/**
 * Validate time spent
 */
export function validateTimeSpent(time: number): ValidationResult {
  if (typeof time !== 'number' || !Number.isFinite(time)) {
    return { valid: false, error: 'Time spent must be a number' };
  }

  if (time < 0) {
    return { valid: false, error: 'Time spent must be a positive number' };
  }

  return { valid: true };
}

/**
 * Sanitize string input (basic XSS prevention)
 */
export function sanitizeString(input: string): string {
  if (typeof input !== 'string') {
    return '';
  }

  return input
    .replace(/[<>]/g, '') // Remove angle brackets
    .trim();
}

/**
 * Validate UUID format
 */
export function validateUUID(uuid: string): ValidationResult {
  const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  
  if (!uuid || !uuidRegex.test(uuid)) {
    return { valid: false, error: 'Invalid UUID format' };
  }

  return { valid: true };
}

/**
 * Validate query parameters
 */
export function validateQueryParams(params: Record<string, unknown>): ValidationResult {
  for (const [key, value] of Object.entries(params)) {
    if (value !== null && value !== undefined && typeof value === 'string') {
      // Check for potential SQL injection patterns
      if (/['";\\]/.test(value)) {
        return { valid: false, error: `Invalid characters in parameter: ${key}` };
      }
    }
  }

  return { valid: true };
}

