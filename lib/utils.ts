import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

/**
 * Get the base URL for the application
 * Returns the correct URL for both development and production environments
 */
export function getBaseUrl(): string {
  // Check if we're in a browser environment
  if (typeof window !== 'undefined') {
    return window.location.origin;
  }
  
  // Server-side: prioritize custom app URL for production
  if (process.env.NEXT_PUBLIC_APP_URL) {
    return process.env.NEXT_PUBLIC_APP_URL;
  }
  
  // Production: Use main domain instead of preview URLs
  if (process.env.NODE_ENV === 'production') {
    return 'https://fluxo-v3.vercel.app';
  }
  
  // Server-side: check for Vercel URL (for development/preview)
  if (process.env.VERCEL_URL) {
    return `https://${process.env.VERCEL_URL}`;
  }
  
  // Fallback to localhost for development
  return 'http://localhost:3000';
}

/**
 * Format duration from milliseconds to human readable string
 */
export function formatDuration(ms: number): string {
  if (ms < 0) return '0s'
  
  const seconds = Math.floor(ms / 1000)
  const minutes = Math.floor(seconds / 60)
  const hours = Math.floor(minutes / 60)
  const days = Math.floor(hours / 24)

  if (days > 0) return `${days}d ${hours % 24}h`
  if (hours > 0) return `${hours}h ${minutes % 60}m`
  if (minutes > 0) return `${minutes}m ${seconds % 60}s`
  return `${seconds}s`
}

/**
 * Format currency from cents to dollar string
 */
export function formatCurrency(cents: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2
  }).format(cents / 100)
}

/**
 * Format percentage with one decimal place
 */
export function formatPercentage(value: number): string {
  return `${value.toFixed(1)}%`
}

/**
 * Get relative time string
 */
export function formatRelativeTime(date: Date | string | number): string {
  // Convert input to Date object if it's not already
  let dateObj: Date;
  
  if (date instanceof Date) {
    dateObj = date;
  } else if (typeof date === 'string' || typeof date === 'number') {
    dateObj = new Date(date);
  } else {
    // Fallback to current date if invalid input
    dateObj = new Date();
  }
  
  // Check if the date is valid
  if (isNaN(dateObj.getTime())) {
    return 'Invalid date';
  }
  
  const now = new Date();
  const diffMs = now.getTime() - dateObj.getTime();
  const diffMinutes = Math.floor(diffMs / (1000 * 60));
  const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

  if (diffMinutes < 1) return 'just now'
  if (diffMinutes < 60) return `${diffMinutes}m ago`
  if (diffHours < 24) return `${diffHours}h ago`
  if (diffDays < 7) return `${diffDays}d ago`
  
  return dateObj.toLocaleDateString()
}

/**
 * Generate random ID for demo purposes
 */
export function generateId(): string {
  return Math.random().toString(36).substr(2, 9)
}

/**
 * Get status color class based on status type
 */
export function getStatusColor(status: string): string {
  const colors: Record<string, string> = {
    // Agent status
    online: 'text-agent-online',
    busy: 'text-agent-busy',
    offline: 'text-agent-offline',
    error: 'text-agent-error',
    
    // Workflow status
    pending: 'text-workflow-pending',
    active: 'text-workflow-active',
    completed: 'text-workflow-completed',
    failed: 'text-workflow-failed',
    
    // Payment status
    processing: 'text-yellow-500',
    paid: 'text-green-500',
    failed_payment: 'text-red-500',
    
    // General status
    success: 'text-green-500',
    warning: 'text-yellow-500',
    danger: 'text-red-500',
    info: 'text-blue-500'
  }
  
  return colors[status] || 'text-gray-500'
}

/**
 * Get background color class based on status type
 */
export function getStatusBgColor(status: string): string {
  const colors: Record<string, string> = {
    // Agent status
    online: 'bg-green-100 dark:bg-green-900/20',
    busy: 'bg-yellow-100 dark:bg-yellow-900/20',
    offline: 'bg-gray-100 dark:bg-gray-900/20',
    error: 'bg-red-100 dark:bg-red-900/20',
    
    // Workflow status
    pending: 'bg-purple-100 dark:bg-purple-900/20',
    active: 'bg-blue-100 dark:bg-blue-900/20',
    completed: 'bg-green-100 dark:bg-green-900/20',
    failed: 'bg-red-100 dark:bg-red-900/20',
    
    // Payment status
    processing: 'bg-yellow-100 dark:bg-yellow-900/20',
    paid: 'bg-green-100 dark:bg-green-900/20',
    failed_payment: 'bg-red-100 dark:bg-red-900/20'
  }
  
  return colors[status] || 'bg-gray-100 dark:bg-gray-900/20'
}

/**
 * Truncate text with ellipsis
 */
export function truncateText(text: string, maxLength: number): string {
  if (text.length <= maxLength) return text
  return text.slice(0, maxLength) + '...'
}

/**
 * Debounce function for search and filters
 */
export function debounce<T extends (...args: Parameters<T>) => ReturnType<T>>(
  func: T,
  delay: number
): (...args: Parameters<T>) => void {
  let timeoutId: NodeJS.Timeout
  return (...args: Parameters<T>) => {
    clearTimeout(timeoutId)
    timeoutId = setTimeout(() => func(...args), delay)
  }
}
