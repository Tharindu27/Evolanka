// Validation rules for the booking checkout forms. Each check returns an error message,
// or an empty string when the value is fine.

export type FieldErrors = Record<string, string>;

export const NOTES_MAX = 300;
const NAME_PATTERN = /^[\p{L}][\p{L}\p{M} .'-]*$/u;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@.]+(\.[^\s@.]+)*\.[A-Za-z]{2,}$/;

export function checkFullName(value: string) {
  const name = value.trim();
  if (!name) return 'Enter the lead traveler’s full name.';
  if (name.length < 2) return 'The name is too short.';
  if (name.length > 80) return 'Keep the name under 80 characters.';
  if (!NAME_PATTERN.test(name)) return 'Use letters only (spaces, hyphens and apostrophes are fine).';
  return '';
}

export function checkEmail(value: string) {
  const email = value.trim();
  if (!email) return 'Enter an email address.';
  if (email.length > 120 || !EMAIL_PATTERN.test(email)) return 'Enter a valid email address, e.g. name@example.com.';
  return '';
}

export function checkPhone(value: string) {
  const phone = value.trim();
  if (!phone) return 'Enter a mobile number.';
  if (!/^\+?[\d\s()-]+$/.test(phone)) return 'Use digits only, with an optional + country code.';
  const digits = phone.replace(/\D/g, '');
  if (digits.length < 7 || digits.length > 15) return 'Enter a mobile number with 7 to 15 digits.';
  return '';
}

export function checkCountry(value: string) {
  const country = value.trim();
  if (!country) return 'Enter your country of residence.';
  if (country.length < 2 || country.length > 56 || !NAME_PATTERN.test(country)) return 'Enter a valid country name.';
  return '';
}

export function checkNotes(value: string) {
  return value.trim().length > NOTES_MAX ? `Keep your message under ${NOTES_MAX} characters.` : '';
}

export type TextRule = {
  label: string;
  required?: boolean;
  minLength?: number;
  maxLength?: number;
  pattern?: RegExp;
  patternMessage?: string;
};

export function checkText(value: string, rule: TextRule) {
  const text = value.trim();
  if (!text) return rule.required ? `Enter your ${rule.label.toLowerCase()}.` : '';
  if (rule.minLength && text.length < rule.minLength) return `Enter at least ${rule.minLength} characters.`;
  if (rule.maxLength && text.length > rule.maxLength) return `Keep this under ${rule.maxLength} characters.`;
  if (rule.pattern && !rule.pattern.test(text)) return rule.patternMessage ?? 'This value is not valid.';
  return '';
}

// ---- Cards ----

export type CardBrand = 'visa' | 'mastercard' | 'amex' | 'unknown';
export type CardInput = { name: string; number: string; expiry: string; cvc: string };

export const detectBrand = (digits: string): CardBrand => {
  if (/^4/.test(digits)) return 'visa';
  // Mastercard: 51–55, or the 2221–2720 range.
  if (/^(5[1-5]|222[1-9]|22[3-9]\d|2[3-6]\d\d|27[01]\d|2720)/.test(digits)) return 'mastercard';
  if (/^3[47]/.test(digits)) return 'amex';
  return 'unknown';
};

const brandLengths: Record<CardBrand, number[]> = {
  visa: [13, 16, 19],
  mastercard: [16],
  amex: [15],
  unknown: [],
};

export function passesLuhn(digits: string) {
  let sum = 0;
  for (let index = 0; index < digits.length; index += 1) {
    let digit = Number(digits[digits.length - 1 - index]);
    if (index % 2 === 1) {
      digit *= 2;
      if (digit > 9) digit -= 9;
    }
    sum += digit;
  }
  return sum % 10 === 0;
}

export function checkCardName(value: string) {
  const name = value.trim();
  if (!name) return 'Enter the name shown on the card.';
  if (name.length < 2 || name.length > 60 || !NAME_PATTERN.test(name)) return 'Enter the name exactly as it appears on the card.';
  return '';
}

export function checkCardNumber(value: string) {
  const digits = value.replace(/\D/g, '');
  if (!digits) return 'Enter your card number.';
  const brand = detectBrand(digits);
  if (brand === 'unknown') return 'We accept Visa, Mastercard and American Express.';
  if (!brandLengths[brand].includes(digits.length)) return 'The card number is incomplete.';
  if (!passesLuhn(digits)) return 'This card number is not valid. Please check it.';
  return '';
}

export function checkExpiry(value: string, now = new Date()) {
  if (!value) return 'Enter the expiry date.';
  const match = /^(\d{2})\/(\d{2})$/.exec(value);
  if (!match) return 'Enter the expiry date as MM/YY.';
  const month = Number(match[1]);
  const year = 2000 + Number(match[2]);
  if (month < 1 || month > 12) return 'The month must be between 01 and 12.';
  // A card is valid until the end of its expiry month.
  if (new Date(year, month, 1) <= now) return 'This card has expired.';
  if (year > now.getFullYear() + 20) return 'Check the expiry year.';
  return '';
}

export function checkCvc(value: string, cardNumber: string) {
  const amex = detectBrand(cardNumber.replace(/\D/g, '')) === 'amex';
  if (!value) return 'Enter the security code.';
  if (!(amex ? /^\d{4}$/ : /^\d{3}$/).test(value)) return amex ? 'American Express codes have 4 digits.' : 'The security code has 3 digits.';
  return '';
}

export function checkCard(card: CardInput): FieldErrors {
  return {
    name: checkCardName(card.name),
    number: checkCardNumber(card.number),
    expiry: checkExpiry(card.expiry),
    cvc: checkCvc(card.cvc, card.number),
  };
}

export const hasErrors = (errors: FieldErrors) => Object.values(errors).some(Boolean);
