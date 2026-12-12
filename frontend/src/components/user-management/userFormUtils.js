import { COUNTRY_CODES } from '../../constants/countryCodes';

export const SPECIAL_CHAR_REGEX = /[!@#$%^&*(),.?":{}|<>_\-+=\[\]\\/`~]/;

export function getPasswordRules(password = '') {
  return [
    { label: 'Mínimo de 12 caracteres', valid: password.length >= 12 },
    { label: 'Ao menos 1 letra maiúscula (A-Z)', valid: /[A-Z]/.test(password) },
    { label: 'Ao menos 1 letra minúscula (a-z)', valid: /[a-z]/.test(password) },
    { label: 'Ao menos 1 número (0-9)', valid: /\d/.test(password) },
    { label: 'Ao menos 1 caractere especial (!@#$%...)', valid: SPECIAL_CHAR_REGEX.test(password) },
  ];
}

export function isPasswordStrong(password = '') {
  return getPasswordRules(password).every((rule) => rule.valid);
}

export function generateStrongPassword(length = 14) {
  const upper = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  const lower = 'abcdefghijkmnopqrstuvwxyz';
  const digits = '23456789';
  const specials = '!@#$%&*()-_=+';
  const all = upper + lower + digits + specials;

  const getRandomInt = (max) => {
    if (typeof window !== 'undefined' && window.crypto?.getRandomValues) {
      const arr = new Uint32Array(1);
      window.crypto.getRandomValues(arr);
      return arr[0] % max;
    }
    return Math.floor(Math.random() * max);
  };

  const requiredChars = [
    upper[getRandomInt(upper.length)],
    lower[getRandomInt(lower.length)],
    digits[getRandomInt(digits.length)],
    specials[getRandomInt(specials.length)],
  ];

  const targetLength = Math.max(12, length);
  const chars = [...requiredChars];
  while (chars.length < targetLength) {
    chars.push(all[getRandomInt(all.length)]);
  }

  for (let i = chars.length - 1; i > 0; i -= 1) {
    const j = getRandomInt(i + 1);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }

  return chars.join('');
}

export function formatPhoneWithDdd(rawValue = '', ddi = '+55') {
  const digits = rawValue.replace(/\D/g, '');
  if (!digits) return '';

  if (ddi === '+55') {
    const limited = digits.slice(0, 11);
    if (limited.length <= 2) return `(${limited}`;
    if (limited.length <= 6) return `(${limited.slice(0, 2)}) ${limited.slice(2)}`;
    if (limited.length <= 10) {
      return `(${limited.slice(0, 2)}) ${limited.slice(2, 6)}-${limited.slice(6)}`;
    }
    return `(${limited.slice(0, 2)}) ${limited.slice(2, 7)}-${limited.slice(7)}`;
  }

  return digits.slice(0, 13);
}

export function buildFullWhatsapp(ddi = '+55', phoneNumber = '') {
  const digits = phoneNumber.replace(/\D/g, '');
  if (!digits) return null;
  const formatted = formatPhoneWithDdd(digits, ddi);
  return `${ddi} ${formatted}`.trim();
}

export function parseWhatsapp(whatsapp = '') {
  const trimmed = (whatsapp || '').trim();
  if (!trimmed) {
    return { ddi: '+55', phoneNumber: '' };
  }

  const sortedCodes = [...COUNTRY_CODES].sort((a, b) => b.code.length - a.code.length);
  for (const country of sortedCodes) {
    if (trimmed.startsWith(country.code)) {
      const rest = trimmed.slice(country.code.length).trim();
      return {
        ddi: country.code,
        phoneNumber: formatPhoneWithDdd(rest, country.code),
      };
    }
  }

  return {
    ddi: '+55',
    phoneNumber: formatPhoneWithDdd(trimmed, '+55'),
  };
}
