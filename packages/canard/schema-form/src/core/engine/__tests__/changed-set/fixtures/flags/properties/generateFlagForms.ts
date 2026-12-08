import { FLAG_FORM_PARTS, type FormPart, type Pick } from './flagFormParts';
import type { FlagForm, FormOp } from './types';

/** A seeded source of numbers in [0, 1) (mulberry32), so the corpus is the same in every run. */
const createRandom = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let value = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  value = (value + Math.imul(value ^ (value >>> 7), 61 | value)) ^ value;
  return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
};

/**
 * Generate the flag property corpus. Form i takes read kind i first while kinds remain, so every
 * kind of `FLAG_FORM_PARTS` leads a form, then one or two more kinds at random (at most one loop).
 * Each form has an unrelated field `u`, and its operations are five draws from its parts, one
 * write to `/u` and one context change, in a seeded order.
 * @param count - Number of forms, at least the number of read kinds
 * @param seed - Seed of the order and the choices
 * @returns The forms
 */
export function generateFlagForms(count: number, seed: number): FlagForm[] {
  const random = createRandom(seed);
  const pick: Pick = (options) => options[Math.floor(random() * options.length)];
  const kinds = Object.keys(FLAG_FORM_PARTS);
  return Array.from({ length: count }, (_, ordinal) => {
    const chosen = [kinds[ordinal % kinds.length]];
    const extra = Math.floor(random() * 3);
    while (chosen.length <= extra) {
      const kind = pick(kinds);
      if (kind === 'loop' && chosen.includes('loop')) continue;
      chosen.push(kind);
    }
    const parts: FormPart[] = chosen.map((kind, k) => FLAG_FORM_PARTS[kind](k));
    const ops: FormOp[] = Array.from({ length: 5 }, () => pick(parts).drawOp(pick));
    const unrelatedAt = Math.floor(random() * (ops.length + 1));
    ops.splice(unrelatedAt, 0, { kind: 'write', path: '/u', value: `u${ordinal}` });
    ops.splice(Math.floor(random() * (ops.length + 1)), 0, { kind: 'context', v: pick([1, 2]) });
    const allOf = parts.flatMap((part) => part.allOf ?? []);
    return {
      name: `G${ordinal} ${chosen.join('+')}`,
      schema: {
        type: 'object',
        properties: Object.assign({ u: { type: 'string' } }, ...parts.map((part) => part.properties)),
        ...(allOf.length && { allOf }),
      },
      value: Object.assign({ u: 'u' }, ...parts.map((part) => part.value)),
      ops,
      flags: parts.map((part) => part.site),
      unrelated: ops.flatMap((op, index) =>
        op.kind === 'write' && op.path === '/u' ? [index] : []),
    };
  });
}
