/**
 * Application Constants
 * Centralized constants to avoid magic numbers and strings
 */

// API Configuration
export const API_CONFIG = {
  RETRY_ATTEMPTS: 3,
  RETRY_DELAY: 1000,
  REQUEST_TIMEOUT: 30000,
  REFRESH_INTERVAL: 60000, // 1 minute
} as const;

// Cache Keys
export const CACHE_KEYS = {
  USER_PROFILE: '/users/me',
  USER_SKILLS: '/users/me/skills',
  DASHBOARD_STATS: '/analytics/progress',
  DAILY_PLAYLIST: '/playlists/daily',
  INSIGHTS: '/insights',
} as const;

// Local Storage Keys
export const STORAGE_KEYS = {
  THEME: 'theme',
  MOCK_USER: 'mockUser',
  ONBOARDING_COMPLETE: 'onboardingComplete',
  SHOW_TOUR: 'showTour',
  TOUR_COMPLETED: 'tourCompleted',
  USER_PREFERENCES: 'userPreferences',
  PWA_INSTALL_DISMISSED: 'pwa-install-dismissed',
} as const;

// Playlist Types
export const PLAYLIST_TYPES = {
  DAILY: 'daily',
  WEEKLY: 'weekly',
  BIWEEKLY: 'biweekly',
  GOAL_BASED: 'goal-based',
} as const;

// Call Frequencies
export const CALL_FREQUENCIES = {
  NEVER: 'never',
  DAILY: 'daily',
  WEEKLY: 'weekly',
  BIWEEKLY: 'biweekly',
} as const;

// Days of Week
export const DAYS_OF_WEEK = [
  'monday',
  'tuesday',
  'wednesday',
  'thursday',
  'friday',
  'saturday',
  'sunday',
] as const;

// Service Worker
export const SERVICE_WORKER = {
  CACHE_NAME: 'lifelong-learning-v1',
  RUNTIME_CACHE: 'lifelong-learning-runtime-v1',
  SCRIPT_PATH: '/sw.js',
} as const;

// Error Messages
export const ERROR_MESSAGES = {
  NETWORK_ERROR: 'Network error. Please check your connection.',
  UNAUTHORIZED: 'You are not authorized. Please log in.',
  NOT_FOUND: 'The requested resource was not found.',
  SERVER_ERROR: 'Server error. Please try again later.',
  UNKNOWN_ERROR: 'An unexpected error occurred.',
  FAILED_TO_LOAD: 'Failed to load data. Please try again.',
  FAILED_TO_UPDATE: 'Failed to update. Please try again.',
  FAILED_TO_CREATE: 'Failed to create. Please try again.',
  FAILED_TO_DELETE: 'Failed to delete. Please try again.',
} as const;

// Success Messages
export const SUCCESS_MESSAGES = {
  PROFILE_UPDATED: 'Profile updated successfully',
  PREFERENCES_UPDATED: 'Preferences updated successfully',
  SESSION_COMPLETED: 'Session completed successfully',
  PLAYLIST_GENERATED: 'Playlist generated successfully',
} as const;

// Validation
export const VALIDATION = {
  MIN_PASSWORD_LENGTH: 8,
  MAX_EMAIL_LENGTH: 255,
  MAX_NAME_LENGTH: 100,
  MIN_PERFORMANCE_SCORE: 0,
  MAX_PERFORMANCE_SCORE: 100,
} as const;

