/**
 * Accent-free, lower-case matching for Vietnamese ("nguyen" finds "Nguyễn"),
 * the same in TypeScript and in SQL (`translate`), so no `unaccent`
 * extension is needed.
 */
const GROUPS: ReadonlyArray<[base: string, accented: string]> = [
  ['a', 'àáạảãâầấậẩẫăằắặẳẵ'],
  ['e', 'èéẹẻẽêềếệểễ'],
  ['i', 'ìíịỉĩ'],
  ['o', 'òóọỏõôồốộổỗơờớợởỡ'],
  ['u', 'ùúụủũưừứựửữ'],
  ['y', 'ỳýỵỷỹ'],
  ['d', 'đ'],
];

const FROM = GROUPS.map(([, accented]) => accented).join('');
const TO = GROUPS.map(([base, accented]) =>
  base.repeat([...accented].length),
).join('');
const MAP = new Map([...FROM].map((char, index) => [char, TO[index]]));

export function foldVietnamese(value: string): string {
  return [...value.normalize('NFC').toLowerCase()]
    .map((char) => MAP.get(char) ?? char)
    .join('');
}

/** SQL expression folding `expression` the same way as foldVietnamese. */
export function foldVietnameseSql(expression: string): string {
  return `translate(lower(${expression}), '${FROM}', '${TO}')`;
}

/** Escapes LIKE wildcards so user input matches literally. */
export function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, (char) => `\\${char}`);
}
