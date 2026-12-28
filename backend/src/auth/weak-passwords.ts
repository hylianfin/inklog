/** The passwords that are tried first, without the digits and signs around them. */
const common = new Set(
  `password passwort passw0rd p@ssword p@ssw0rd motdepasse contraseña
  qwertyui qwertyuiop qwerty azertyui azertyuiop azerty qwertz qwertzui asdfghjk
  asdfghjkl asdfasdf zxcvbnm zxcvbnmm abcdefgh abcdefghi abcdefg abcabc
  abcd iloveyou loveyou iloveu letmein welcome sunshine princess football
  baseball superman batman trustno dragon monkey shadow master michael jennifer
  jordan charlie starwars computer internet whatever pokemon minecraft fortnite
  roblox nintendo splatoon splatfest inkling octoling squid squidkid woomy
  inklog changeme default admin administrator secret test testtest hello
  hellohello`.split(/\s+/),
);

/** Whether a password is among the first ones that anyone would guess. */
export function isWeak(password: string) {
  const typed = password.toLowerCase();
  const word = typed.replace(/^[^\p{L}]+|[^\p{L}]+$/gu, '');
  return (
    common.has(typed) ||
    common.has(word) ||
    // One or two characters over and over, or a run such as 12345678.
    new Set(typed).size <= 2 ||
    isRun(typed)
  );
}

/** Whether a password is just someone's own name or email address. */
export const isOwnName = (password: string, names: (string | undefined)[]) =>
  names.some((name) => name?.toLowerCase() === password.toLowerCase());

function isRun(text: string) {
  const steps = Array.from(
    { length: text.length - 1 },
    (_, index) => text.charCodeAt(index + 1) - text.charCodeAt(index),
  );
  // 0 comes after 9 on a keyboard.
  return (
    steps.every((step) => step === 1 || step === -9) ||
    steps.every((step) => step === -1 || step === 9)
  );
}
