import type { ProbeForm } from '../../differential-probe/types';
import { permuteSchema } from '../claims/permuteSchema';
import type { Operation, Schema, Settlement } from '../types';
import { fieldCases, inferredFieldCase } from './rejectedSource/fieldCases';

/** Grid size before the appended inferred-string profiles. */
const typedSeedCount = fieldCases.length * 12;

/** Twelve profiles per field case, deterministic in test and replay. */
export const rejectedSourceSeeds = Array.from(
  { length: typedSeedCount + 12 },
  (_, seed) => seed,
);

/**
 * Generate one form varying the load, default, rules and declaration order.
 * @param seed - A non-negative integer from rejectedSourceSeeds.
 * @returns The form and history replayed by both readers.
 */
export function generateRejectedSourceForm(seed: number) {
  const isTyped = seed < typedSeedCount;
  const fieldIndex = isTyped ? seed % fieldCases.length : fieldCases.length;
  const profile = isTyped
    ? Math.floor(seed / fieldCases.length)
    : seed - typedSeedCount;
  const field = fieldCases[fieldIndex] ?? inferredFieldCase;
  const cycle = Math.floor(profile / 6);
  const defaultIndex = (profile + fieldIndex + cycle) % 6;
  const ruleIndex = (profile + Math.floor(fieldIndex / 2) + cycle * 2) % 6;
  const selectedDefault = defaultIndex === 2 || defaultIndex === 3;
  const selectedWhileLive = defaultIndex === 3;
  const source = [
    undefined,
    field.accepted,
    field.convertible,
    field.rejectedScalar,
    field.rejectedContainer,
    null,
  ][profile % 6];
  const focus: Schema = {
    ...field.schema,
    ...(defaultIndex === 1 ? { default: field.fill } : {}),
    controls: {
      active: '../open === true',
      ...(ruleIndex === 1 || ruleIndex === 2
        ? {
            derived:
              '../trigger === true ? (' +
              JSON.stringify(
                ruleIndex === 1 ? field.fill : field.rejectedContainer,
              ) +
              ') : undefined',
          }
        : {}),
    },
  };
  const open: Settlement = { path: '/open', value: true };
  const close: Settlement = { path: '/open', value: false };
  const data = {
    open: true,
    narrow: false,
    ...(selectedWhileLive ? { choose: false } : {}),
    echo: '3',
    union: 'word',
    trigger: true,
    tuple: ['left', 3, 4],
    ...(source !== undefined ? { focus: source } : {}),
    ...(defaultIndex === 4 ? { box: { keep: '2', fill: 'bad' } } : {}),
    ...(defaultIndex === 5 ? { list: ['2', 'bad'] } : {}),
  };
  const schema = permuteSchema(
    {
      type: 'object',
      properties: {
        open: { type: 'boolean' },
        narrow: { type: 'boolean' },
        choose: { type: 'boolean', default: selectedDefault },
        echo: { type: 'number' },
        union: { type: ['string', 'number'] },
        focus,
        trigger: {
          type: 'boolean',
          ...(ruleIndex >= 3
            ? {
                controls: {
                  injectTo: (value: unknown) =>
                    value === true
                      ? ruleIndex === 5
                        ? { '/box': { keep: 7, fill: 8 } }
                        : {
                            '/focus':
                              ruleIndex === 3
                                ? field.fill
                                : field.rejectedContainer,
                          }
                      : {},
                },
              }
            : {}),
        },
        tuple: {
          type: 'array',
          prefixItems: [{ type: 'string' }, { type: 'number' }],
        },
        ...(defaultIndex === 4 || ruleIndex === 5
          ? {
              box: {
                type: 'object',
                ...(defaultIndex === 4
                  ? { default: { keep: 7, fill: 8 } }
                  : {}),
                properties: {
                  keep: { type: 'number' },
                  fill: { type: 'number', default: 9 },
                },
              },
            }
          : {}),
        ...(defaultIndex === 5
          ? { list: { type: 'array', items: { type: 'number', default: 4 } } }
          : {}),
        ...(isTyped && profile % 3 === 0
          ? {
              stopper: { type: 'boolean', default: true },
              contender: {
                type: 'number',
                default: 5,
                controls: { active: '../stopper !== true' },
              },
              receipt: {
                type: 'number',
                controls: { derived: '../contender' },
              },
            }
          : {}),
      },
      allOf: [
        {
          controls: { active: './narrow === true' },
          properties: {
            union: { type: 'number' },
            ...(field.narrowedType && { focus: { type: field.narrowedType } }),
          },
        },
        ...(selectedDefault
          ? [
              {
                controls: { active: './choose === true' },
                properties: {
                  focus: {
                    type: field.schema.type ?? 'string',
                    default: field.fill,
                  },
                },
              },
            ]
          : []),
      ],
    },
    seed,
  );
  const operations: (Operation | { kind: 'reload-output' })[] = [
    { path: '/echo', value: 3 },
    close,
    open,
    { kind: 'batch', writes: [close, open] },
    { path: '/narrow', value: true },
    { path: '/narrow', value: false },
    { kind: 'remove', path: '/tuple', index: 0 },
    { kind: 'reset', path: '/tuple' },
    ...(selectedWhileLive
      ? [
          { path: '/trigger', value: false },
          { path: '/focus', value: field.rejectedContainer },
          { path: '/choose', value: true },
        ]
      : []),
    { kind: 'reload-output' },
  ];
  return {
    name: 'Rejected source form ' + seed,
    schema,
    data,
    operations,
    identityPaths: ['/focus', '/tuple/0', '/tuple/1', '/union'],
    compareSource: true,
  } satisfies ProbeForm;
}
