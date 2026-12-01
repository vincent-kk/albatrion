import type { Operation, Schema, Settlement } from '../types';

/**
 * Build a history with a rejected number, object or child, and narrowed union.
 * @param seed - Non-negative integer that selects declaration order and object input.
 * @returns A shared form, history, and expected default values.
 */
export function generateRejectedSourceForm(seed: number) {
  const selectedDefault = seed + 10;
  const unionDefault = seed + 20;
  const childDefault = seed + 30;
  const formula = seed + 40;
  const select: Schema = { type: 'boolean', default: true };
  const n: Schema = { type: 'number', default: 1 };
  const hasInitialObject = seed % 2 === 0;
  const schema: Schema = {
    type: 'object',
    properties: {
      ...(seed < 2 ? { n, select } : { select, n }),
      formula: { type: 'number', controls: { derived: String(formula) } },
      box: {
        type: 'object',
        default: { keep: 8, outer: childDefault },
        properties: {
          keep: { type: 'number', default: 6 },
          outer: { type: 'number', default: 7 },
          inner: { type: 'number', default: 9 },
        },
      },
      open: { type: 'boolean' },
      narrow: { type: 'boolean' },
      p: {
        type: ['string', 'number'],
        default: unionDefault,
        controls: { active: '../open === true' },
      },
    },
    allOf: [
      {
        controls: { active: './select === true' },
        properties: { n: { default: selectedDefault } },
      },
      {
        controls: { active: './open === true && ./narrow === true' },
        properties: { p: { type: 'number' } },
      },
    ],
  };
  const data = {
    n: 'bad',
    formula: 'bad',
    box: hasInitialObject ? { keep: '2', outer: 'bad' } : null,
    open: true,
    narrow: false,
    p: 'word',
  };
  const saved = {
    select: true,
    formula,
    box: { keep: hasInitialObject ? 2 : 8, outer: childDefault, inner: 9 },
    open: true,
    narrow: false,
    p: 'word',
  };
  const reopen = [
    { path: '/open', value: false },
    { path: '/open', value: true },
  ] as const satisfies readonly Settlement[];
  const operations = [
    { path: '/n', value: 'bad' },
    { kind: 'load', value: saved },
    { path: '/narrow', value: true },
    { kind: 'batch', writes: reopen },
    { path: '/narrow', value: false },
  ] as const satisfies readonly Operation[];

  return {
    schema,
    data,
    operations,
    saved,
    reopen,
    selectedDefault,
    unionDefault,
  };
}
