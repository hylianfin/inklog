import { birthSchema, isOldEnough } from './age-check.js';

describe('isOldEnough', () => {
  const today = new Date('2026-12-27T12:00:00Z');

  it('waits until the month of the 13th birthday is over', () => {
    expect(isOldEnough({ year: 2013, month: 11 }, today)).toBe(true);
    expect(isOldEnough({ year: 2013, month: 12 }, today)).toBe(false);
    expect(
      isOldEnough({ year: 2013, month: 12 }, new Date('2027-01-01T00:00:00Z')),
    ).toBe(true);
  });

  it('knows children and adults apart', () => {
    expect(isOldEnough({ year: 1990, month: 1 }, today)).toBe(true);
    expect(isOldEnough({ year: 2014, month: 1 }, today)).toBe(false);
    expect(isOldEnough({ year: 2030, month: 1 }, today)).toBe(false);
  });

  it('only takes real months and years', () => {
    expect(birthSchema.safeParse({ year: 2000, month: 13 }).success).toBe(
      false,
    );
    expect(birthSchema.safeParse({ year: 20, month: 1 }).success).toBe(false);
  });
});
