import { isUnrelated } from './unrelatedData';

/**
 * Spell a value for a line of a record, without the unrelated fields and without definitions, which a form with such a
 * field can have more of.
 * @param value - Data or a schema.
 * @returns The text; `undefined` and functions have one of their own.
 */
export const spellDetail = (value: unknown): string =>
  JSON.stringify(value, (key, each) => {
    if (key === '$defs' || isUnrelated(key)) return undefined;
    if (typeof each === 'function') return 'function';
    return each === undefined ? 'undefined' : each;
  });
