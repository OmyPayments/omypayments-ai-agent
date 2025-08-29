import { describe, it, expect } from 'vitest';
import { cn, formatCurrency, formatPercentage, formatRelativeTime } from './utils';

describe('utils', () => {
  describe('cn (className utility)', () => {
    it('should combine class names correctly', () => {
      expect(cn('foo', 'bar')).toBe('foo bar');
    });

    it('should handle conditional classes', () => {
      expect(cn('foo', false && 'bar', 'baz')).toBe('foo baz');
      expect(cn('foo', true && 'bar', 'baz')).toBe('foo bar baz');
    });

    it('should merge tailwind classes correctly', () => {
      expect(cn('px-2 py-1', 'px-4')).toBe('py-1 px-4');
      expect(cn('text-red-500', 'text-blue-500')).toBe('text-blue-500');
    });

    it('should handle undefined and null values', () => {
      expect(cn('foo', undefined, null, 'bar')).toBe('foo bar');
    });

    it('should handle empty strings', () => {
      expect(cn('', 'foo', '', 'bar', '')).toBe('foo bar');
    });
  });

  describe('formatCurrency', () => {
    it('should format cents to dollars correctly', () => {
      expect(formatCurrency(100)).toBe('$1.00');
      expect(formatCurrency(1000)).toBe('$10.00');
      expect(formatCurrency(12345)).toBe('$123.45');
    });

    it('should handle zero', () => {
      expect(formatCurrency(0)).toBe('$0.00');
    });

    it('should handle large amounts', () => {
      expect(formatCurrency(999999)).toBe('$9,999.99');
      expect(formatCurrency(100000000)).toBe('$1,000,000.00');
    });

    it('should handle negative amounts', () => {
      expect(formatCurrency(-100)).toBe('-$1.00');
      expect(formatCurrency(-12345)).toBe('-$123.45');
    });
  });

  describe('formatPercentage', () => {
    it('should format percentages with one decimal place', () => {
      expect(formatPercentage(50)).toBe('50.0%');
      expect(formatPercentage(75)).toBe('75.0%');
      expect(formatPercentage(100)).toBe('100.0%');
    });

    it('should handle decimal percentages', () => {
      expect(formatPercentage(12.3)).toBe('12.3%');
      expect(formatPercentage(0.56)).toBe('0.6%');
    });

    it('should handle zero', () => {
      expect(formatPercentage(0)).toBe('0.0%');
    });

    it('should handle values greater than 100', () => {
      expect(formatPercentage(150)).toBe('150.0%');
      expect(formatPercentage(225.5)).toBe('225.5%');
    });

    it('should round to one decimal place', () => {
      expect(formatPercentage(12.34)).toBe('12.3%');
      expect(formatPercentage(12.56)).toBe('12.6%');
    });
  });

  describe('formatRelativeTime', () => {
    const now = new Date();
    
    it('should format seconds ago as "just now"', () => {
      const tenSecondsAgo = new Date(now.getTime() - 10 * 1000);
      const thirtySecondsAgo = new Date(now.getTime() - 30 * 1000);
      expect(formatRelativeTime(tenSecondsAgo)).toBe('just now');
      expect(formatRelativeTime(thirtySecondsAgo)).toBe('just now');
    });

    it('should format minutes ago', () => {
      const fiveMinutesAgo = new Date(now.getTime() - 5 * 60 * 1000);
      const thirtyMinutesAgo = new Date(now.getTime() - 30 * 60 * 1000);
      expect(formatRelativeTime(fiveMinutesAgo)).toBe('5m ago');
      expect(formatRelativeTime(thirtyMinutesAgo)).toBe('30m ago');
    });

    it('should format hours ago', () => {
      const twoHoursAgo = new Date(now.getTime() - 2 * 60 * 60 * 1000);
      const tenHoursAgo = new Date(now.getTime() - 10 * 60 * 60 * 1000);
      expect(formatRelativeTime(twoHoursAgo)).toBe('2h ago');
      expect(formatRelativeTime(tenHoursAgo)).toBe('10h ago');
    });

    it('should format days ago', () => {
      const threeDaysAgo = new Date(now.getTime() - 3 * 24 * 60 * 60 * 1000);
      const sixDaysAgo = new Date(now.getTime() - 6 * 24 * 60 * 60 * 1000);
      expect(formatRelativeTime(threeDaysAgo)).toBe('3d ago');
      expect(formatRelativeTime(sixDaysAgo)).toBe('6d ago');
    });

    it('should handle "just now" for very recent times', () => {
      const oneSecondAgo = new Date(now.getTime() - 1000);
      const zeroSecondsAgo = new Date(now.getTime());
      expect(formatRelativeTime(oneSecondAgo)).toBe('just now');
      expect(formatRelativeTime(zeroSecondsAgo)).toBe('just now');
    });

    it('should handle future dates as "just now"', () => {
      const inFiveMinutes = new Date(now.getTime() + 5 * 60 * 1000);
      expect(formatRelativeTime(inFiveMinutes)).toBe('just now');
    });

    it('should handle dates older than 7 days with locale date string', () => {
      const twoWeeksAgo = new Date(now.getTime() - 14 * 24 * 60 * 60 * 1000);
      expect(formatRelativeTime(twoWeeksAgo)).toBe(twoWeeksAgo.toLocaleDateString());
    });

    it('should handle invalid dates', () => {
      expect(formatRelativeTime(new Date('invalid'))).toBe('Invalid date');
    });
  });
});