import { describe, it, expect } from 'vitest';
import { displayDay, isPresent, segments } from '../../../src/api/format';

describe('isPresent', () => {
  it.each([
    ['text', true],
    ['  padded ', true],
    [0, true],
    [42, true],
    [false, true],
    [true, true],
    ['', false],
    ['   ', false],
    [null, false],
    [undefined, false],
    [Number.NaN, false],
    [Number.POSITIVE_INFINITY, false],
    [{}, false],
    [[], false],
  ])('%j -> %s', (value, expected) => {
    expect(isPresent(value)).toBe(expected);
  });
});

describe('displayDay', () => {
  it.each([
    ['2026-01-15T08:30:00', '2026-01-15'],
    ['2024-02-29', '2024-02-29'],
    ['0', undefined],
    ['2026-02-30', undefined],
    ['2026-13-01T00:00:00', undefined],
    ['not a date', undefined],
    ['', undefined],
    [20260115, undefined],
    [null, undefined],
    [undefined, undefined],
  ])('%j -> %j', (value, expected) => {
    expect(displayDay(value)).toBe(expected);
  });
});

describe('segments', () => {
  it('joins the present parts with " | "', () => {
    expect(segments(['Members: 3', undefined, 'Assignable: No'])).toBe('Members: 3 | Assignable: No');
  });

  it('returns undefined when no part is present', () => {
    expect(segments([undefined, '', '  '])).toBeUndefined();
    expect(segments([])).toBeUndefined();
  });
});
