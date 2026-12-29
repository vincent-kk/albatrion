import { expect, it } from 'vitest';

import { countListSteps } from '../../../../../../__tests__/fixtures/countListSteps';
import { blueprint } from '../../../../../compile';
import { buildGraphInput } from '../buildGraphInput';
import { compileGraph } from '../compileGraph';

type AuthoredSchema = Parameters<typeof blueprint>[0];

const number = { type: 'number' };
const refer = (name: string) => ({ $ref: `#/$defs/${name}` });
/** A definition that states one field and takes others as its pieces. */
const link = (parents: readonly string[], field: string) => ({
  type: 'object',
  properties: { [field]: number },
  allOf: parents.map(refer),
});
/** Definitions in levels of three. Each takes some of the level before it, and one definition takes the last level. */
const linkLevels = (levels: number, pick: (at: number) => readonly number[]) => ({
  ...Object.fromEntries(
    Array.from({ length: levels }, (_, level) =>
      [0, 1, 2].map((at) => [
        `L${level}${at}`,
        link(level ? pick(at).map((parent) => `L${level - 1}${parent}`) : ['Base'], `f${level}${at}`),
      ]),
    ).flat(),
  ),
  Top: link([0, 1, 2].map((at) => `L${levels - 1}${at}`), 'top'),
});
/** Definitions in a row. Each takes the one before it once for every choice, with a condition for each. */
const chooseLevels = (widths: readonly number[], hasRates: boolean) =>
  Object.fromEntries(
    widths.map((width, level) => {
      const isLast = level === widths.length - 1;
      return [
        isLast ? 'Top' : `L${level}`,
        {
          type: 'object',
          properties: { [`k${level}`]: number },
          allOf: Array.from({ length: width }, (_, index) => ({
            ...refer(level ? `L${level - 1}` : 'Base'),
            controls: { active: `./k${level} === ${index + 1}` },
            ...(hasRates && {
              properties: { [`rate${level}`]: { ...number, default: index + 1 } },
            }),
          })),
        },
      ];
    }),
  );

/** Forms that authors write, in which several definitions share others: the ways to the base multiply with each level. */
const FAMILIES: Readonly<Record<string, (size: number) => object>> = {
  /** Each definition takes all earlier ones. */
  ancestry: (size) =>
    Object.fromEntries(
      Array.from({ length: size - 1 }, (_, at) => [
        at === size - 2 ? 'Top' : `A${at}`,
        link(['Base', ...Array.from({ length: at }, (_none, before) => `A${before}`)], `f${at}`),
      ]),
    ),
  roles: (levels) => linkLevels(levels, (at) => [at, (at + 1) % 3]),
  mixins: (levels) => linkLevels(levels, () => [0, 1, 2]),
  pricing: (levels) => chooseLevels([6, 4, 3, 3, 4, 3].slice(0, levels), true),
  'two conditions': (levels) => chooseLevels(new Array<number>(levels).fill(2), false),
};

/** Count the declarations of the root, the different ones among them, and what searches look at until the form is compiled. */
function measure(family: string, size: number) {
  const schema = {
    ...refer('Top'),
    $defs: { Base: { type: 'object', properties: { id: number } }, ...FAMILIES[family](size) },
  } as AuthoredSchema;
  const { declarations } = blueprint(schema).root;
  return {
    declarations: declarations.length,
    stated: new Set(declarations.map(({ schemaPath }) => schemaPath)).size,
    searches: countListSteps(() => {
      expect(typeof compileGraph(buildGraphInput(blueprint(schema)))).not.toBe('string');
    }),
  };
}

/**
 * What the forms cost while the blueprint writes every way out: `[family, size, declarations, stated ones, searched elements]`.
 * A change that lowers a number lowers its row as well: a row above what its form costs fails like one below it, so the list
 * stays true.
 */
const ROWS: readonly (readonly [string, number, number, number, number])[] = [
  ['ancestry', 9, 512, 46, 84_192],
  ['ancestry', 10, 1_024, 56, 178_023],
  ['ancestry', 11, 2_048, 67, 379_138],
  ['roles', 7, 1_148, 66, 223_072],
  ['roles', 8, 2_300, 75, 469_933],
  ['roles', 9, 4_604, 84, 990_586],
  ['mixins', 4, 404, 48, 69_262],
  ['mixins', 5, 1_214, 60, 220_399],
  ['mixins', 6, 3_644, 72, 708_658],
  ['pricing', 3, 176, 18, 21_649],
  ['pricing', 4, 530, 22, 72_608],
  ['pricing', 5, 2_122, 27, 340_433],
  ['two conditions', 9, 2_046, 29, 470_156],
  ['two conditions', 10, 4_094, 32, 1_101_575],
  ['two conditions', 11, 8_190, 35, 2_560_474],
];

it.each(ROWS)(
  'compiles %s of size %i for %i declarations of %i stated ones and %i searched elements',
  (family, size, declarations, stated, searches) => {
    const measured = measure(family, size);
    expect(measured).toMatchObject({ declarations, stated });
    expect(measured.searches / searches).toBeGreaterThan(0.9);
    expect(measured.searches / searches).toBeLessThan(1.1);
  },
);
