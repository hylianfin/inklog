import { PasswordAttempts } from './attempts.js';
import { isOwnName, isWeak } from './weak-passwords.js';

describe('isWeak', () => {
  it('refuses what is guessed first', () => {
    for (const password of [
      'password',
      'Password123!',
      '12345678',
      '1234567890',
      '87654321',
      'aaaaaaaa',
      'abababab',
      'Splatoon3',
      'qwertyuiop',
    ]) {
      expect(isWeak(password), password).toBe(true);
    }
    expect(isOwnName('Marina_2026', ['marina_2026'])).toBe(true);
    expect(isOwnName('something else', ['marina', undefined])).toBe(false);
  });

  it('lets others through', () => {
    for (const password of [
      'correct horse battery',
      'splat my rainmaker',
      'k9$fjw02',
      'passwordless future',
    ]) {
      expect(isWeak(password), password).toBe(false);
    }
  });
});

describe('PasswordAttempts', () => {
  const MINUTE = 60_000;

  it('stops after ten tries, for a quarter of an hour', () => {
    const attempts = new PasswordAttempts();
    for (let i = 1; i <= 10; i++) {
      expect(attempts.start('Pearl@example.com', 0).last).toBe(i === 10);
    }
    expect(() => attempts.start('pearl@example.com ', MINUTE)).toThrow(
      'Wait 14 minutes',
    );
    // Others aren't affected.
    expect(() => attempts.start('marina@example.com', MINUTE)).not.toThrow();
    expect(() =>
      attempts.start('pearl@example.com', 15 * MINUTE),
    ).not.toThrow();
  });

  it('starts over after the right password', () => {
    const attempts = new PasswordAttempts();
    for (let i = 0; i < 10; i++) attempts.start('pearl@example.com', 0);
    attempts.succeed('pearl@example.com');
    expect(() => attempts.start('pearl@example.com', 0)).not.toThrow();
  });
});
