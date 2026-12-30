// Plain digits, Indian grouping (1,00,000) or western grouping (100,000),
// followed by up to 2 decimals.
const AMOUNT_REGEX =
  /^(\d+|\d{1,2}(,\d{2})*,\d{3}|\d{1,3}(,\d{3})+)(\.\d{1,2})?$/;

/**
 * Strictly parses a rupee string into integer paise (no float math).
 * Rejects empty strings, zero, negatives, non-numbers, bad comma
 * grouping and more than 2 decimals.
 */
export function parseToPaise(raw) {
  if (typeof raw !== 'string') {
    throw new Error('Amount must be a string.');
  }

  const trimmed = raw.trim();
  if (!AMOUNT_REGEX.test(trimmed)) {
    throw new Error('Enter a valid positive amount with up to 2 decimal places.');
  }

  const [rupeesPart, paisePart = ''] = trimmed.replace(/,/g, '').split('.');
  const total = Number(rupeesPart) * 100 + Number(paisePart.padEnd(2, '0'));

  if (!Number.isSafeInteger(total)) {
    throw new Error('Amount is too large.');
  }
  if (total <= 0) {
    throw new Error('Amount must be greater than zero.');
  }

  return total;
}

/**
 * Formats integer paise for display (e.g., 123450 -> "₹1,234.50").
 */
export function formatPaise(amountPaise, currency = 'INR') {
  if (!Number.isSafeInteger(amountPaise)) {
    throw new Error('Amount in paise must be a safe integer.');
  }

  const sign = amountPaise < 0 ? '-' : '';
  const abs = Math.abs(amountPaise);
  const whole = Math.floor(abs / 100);
  const frac = String(abs % 100).padStart(2, '0');

  const locale = currency === 'INR' ? 'en-IN' : 'en-US';
  const symbol = currency === 'INR' ? '₹' : `${currency} `;

  return `${sign}${symbol}${whole.toLocaleString(locale)}.${frac}`;
}