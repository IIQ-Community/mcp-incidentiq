/**
 * Shared text-rendering rules for tool output (#118): a field IIQ did not send, or sent blank, prints
 * nothing, so no line ever shows a placeholder such as `undefined` or `N/A`.
 */

/** True for a non-blank string, a finite number (including 0) or a boolean (including false). */
export function isPresent(value: unknown): boolean {
  if (typeof value === 'string') return value.trim().length > 0;
  if (typeof value === 'number') return Number.isFinite(value);
  return typeof value === 'boolean';
}

/** A present value as trimmed display text, else undefined (so its line or segment is omitted). */
export function shown(value: unknown): string | undefined {
  return isPresent(value) ? String(value).trim() : undefined;
}

/**
 * The leading `YYYY-MM-DD` of an IIQ date string when it is a real calendar day, else undefined.
 * IIQ dates carry no offset, so the day is read from the text rather than converted through a timezone.
 */
export function displayDay(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
  if (!match) return undefined;
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const date = new Date(Date.UTC(year, month - 1, day));
  const roundTrips = date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
  return roundTrips ? match[0] : undefined;
}

/** The present parts joined with ` | `, or undefined when none is present (so the line is omitted). */
export function segments(parts: Array<string | undefined>): string | undefined {
  const present = parts.filter((part): part is string => isPresent(part));
  return present.length ? present.join(' | ') : undefined;
}

/** Joins the defined lines with newlines, skipping omitted ones. */
export function lines(parts: Array<string | undefined>): string {
  return parts.filter((part): part is string => part !== undefined).join('\n');
}
