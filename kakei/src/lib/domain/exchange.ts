/**
 * Exact decimal arithmetic for the currency-exchange form.
 *
 * Amounts are NUMERIC(16,2) and the app passes validated decimal strings to
 * Postgres, so deriving one side of an exchange from the other must never go
 * through a binary float. Everything here is integer math on BigInt cents and
 * millionths of a rate; the numbers never reach the ledger as floats.
 */

const AMOUNT_DECIMALS = 2;
const RATE_DECIMALS = 6;

const AMOUNT_FACTOR = 10n ** BigInt(AMOUNT_DECIMALS);
const RATE_FACTOR = 10n ** BigInt(RATE_DECIMALS);

/** Half-up division on integers; Postgres rounds `numeric` the same way. */
function divideRound(numerator: bigint, denominator: bigint): bigint {
  if (denominator === 0n) {
    return 0n;
  }

  const negative = numerator < 0n !== denominator < 0n;
  const top = numerator < 0n ? -numerator : numerator;
  const bottom = denominator < 0n ? -denominator : denominator;
  const rounded = (top * 2n + bottom) / (bottom * 2n);

  return negative ? -rounded : rounded;
}

function parseScaled(value: string, decimals: number): bigint | null {
  const trimmed = value.trim().replace(",", ".");

  if (!/^(?:0|[1-9]\d{0,11})(?:\.\d+)?$/.test(trimmed)) {
    return null;
  }

  const [whole, fraction = ""] = trimmed.split(".");

  // More decimals than the target scale are refused instead of truncated.
  if (fraction.length > decimals) {
    return null;
  }

  const padded = fraction.padEnd(decimals, "0");

  return BigInt(whole) * 10n ** BigInt(decimals) + BigInt(padded || "0");
}

function formatScaled(value: bigint, decimals: number): string {
  const factor = 10n ** BigInt(decimals);
  const negative = value < 0n;
  const absolute = negative ? -value : value;
  const whole = absolute / factor;
  const fraction = (absolute % factor).toString().padStart(decimals, "0");

  return `${negative ? "-" : ""}${whole}${decimals > 0 ? `.${fraction}` : ""}`;
}

/** "1234.56" or "1234,56" into integer cents; null when it is not an amount. */
export function parseAmountCents(value: string): bigint | null {
  return parseScaled(value, AMOUNT_DECIMALS);
}

/** A rate such as "3912.4573" into millionths; null when it is not a rate. */
export function parseRateMicros(value: string): bigint | null {
  return parseScaled(value, RATE_DECIMALS);
}

/** Cents back to the decimal string an input and the database both accept. */
export function formatAmount(cents: bigint): string {
  return formatScaled(cents, AMOUNT_DECIMALS);
}

/** Millionths back to a compact rate, without trailing zeros. */
export function formatRate(micros: bigint): string {
  return formatScaled(micros, RATE_DECIMALS)
    .replace(/\.?0+$/, "")
    .replace(/\.$/, "");
}

/** Display only: the rate label the user reads, never a written amount. */
export function rateAsNumber(micros: bigint): number {
  return Number(micros) / Number(RATE_FACTOR);
}

/** What the destination account receives for the amount debited. */
export function counterpartCents(
  amountCents: bigint,
  rateMicros: bigint,
): bigint {
  return divideRound(amountCents * rateMicros, RATE_FACTOR);
}

/** What has to leave the source account to credit a stated counterpart. */
export function amountCentsFor(
  counterpart: bigint,
  rateMicros: bigint,
): bigint | null {
  if (rateMicros <= 0n) {
    return null;
  }

  return divideRound(counterpart * RATE_FACTOR, rateMicros);
}

/** The rate implied by two amounts, for the "1 USD = X COP" label. */
export function rateMicrosFor(
  amountCents: bigint,
  counterpart: bigint,
): bigint | null {
  if (amountCents <= 0n || counterpart <= 0n) {
    return null;
  }

  return divideRound(counterpart * RATE_FACTOR, amountCents);
}

export { AMOUNT_FACTOR, RATE_FACTOR };
