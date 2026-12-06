import { describe, it, expect } from 'vitest';

// Extract the masking functions for testing
const maskEmail = (email: string) => {
  const [local, domain] = email.split('@');
  if (local.length <= 2) {
    return `${local[0]}***@${domain}`;
  }
  return `${local[0]}${'*'.repeat(local.length - 2)}${local[local.length - 1]}@${domain}`;
};

const maskPhone = (phone: string) => {
  if (!phone) return phone;
  if (phone.length <= 4) return phone;

  // Handle international format (e.g., +8801612345678)
  if (phone.startsWith('+')) {
    const match = phone.match(/^(\+\d{1,3})(\d+)(\d{2,4})$/);
    if (match) {
      const [, countryCode, middle, last] = match;
      return `${countryCode}${'*'.repeat(middle.length)}${last}`;
    }
  }

  // Handle local format (e.g., 01620015801 - Bangladesh 11-digit numbers)
  // Show first 3 digits, mask middle, show last 2 digits
  if (phone.length >= 7) {
    const visibleStart = 3;
    const visibleEnd = 2;
    const maskedLength = phone.length - visibleStart - visibleEnd;
    return `${phone.slice(0, visibleStart)}${'*'.repeat(maskedLength)}${phone.slice(-visibleEnd)}`;
  }

  // Fallback for very short numbers
  return phone.slice(0, 2) + '*'.repeat(phone.length - 4) + phone.slice(-2);
};

describe('UserContactDisplay masking functions', () => {
  describe('maskEmail', () => {
    it('should mask email with first character, asterisks, and last character before @', () => {
      expect(maskEmail('hasan1@gmail.com')).toBe('h****1@gmail.com');
      expect(maskEmail('john.doe@example.com')).toBe('j******e@example.com');
    });

    it('should handle short local parts', () => {
      expect(maskEmail('ab@gmail.com')).toBe('a***@gmail.com');
    });

    it('should preserve domain', () => {
      expect(maskEmail('user@test.com')).toBe('u**r@test.com');
    });
  });

  describe('maskPhone', () => {
    it('should mask Bangladesh local format (11 digits starting with 0)', () => {
      expect(maskPhone('01620015801')).toBe('016******01');
      expect(maskPhone('01712345678')).toBe('017******78');
      expect(maskPhone('01898765432')).toBe('018******32');
    });

    it('should mask international format (with country code)', () => {
      expect(maskPhone('+8801612345678')).toBe('+880********78');
      expect(maskPhone('+14155552671')).toBe('+141******71');
    });

    it('should handle short numbers without masking', () => {
      expect(maskPhone('1234')).toBe('1234');
      expect(maskPhone('123')).toBe('123');
    });

    it('should handle empty or null input', () => {
      expect(maskPhone('')).toBe('');
      expect(maskPhone(null as any)).toBe(null);
    });

    it('should handle numbers with 7+ digits', () => {
      expect(maskPhone('1234567')).toBe('123**67');
      expect(maskPhone('12345678')).toBe('123***78');
    });
  });
});
