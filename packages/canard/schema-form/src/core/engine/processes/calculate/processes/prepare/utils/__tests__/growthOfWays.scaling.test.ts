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
 * What the forms cost: `[family, size, declarations, stated ones, searched elements]`. A definition is one declaration however many
 * ways lead to it, so there are as many as are stated.
 * A change that lowers a number lowers its row as well: a row above what its form costs fails like one below it, so the list
 * stays true.
 */
const ROWS: readonly (readonly [string, number, number, number, number])[] = [
  ['ancestry', 9, 46, 46, 4_463],
  ['ancestry', 10, 56, 56, 5_296],
  ['ancestry', 11, 67, 67, 6_198],
  ['roles', 7, 66, 66, 9_303],
  ['roles', 8, 75, 75, 10_815],
  ['roles', 9, 84, 84, 12_390],
  ['mixins', 4, 48, 48, 5_802],
  ['mixins', 5, 60, 60, 7_380],
  ['mixins', 6, 72, 72, 9_039],
  ['pricing', 3, 18, 18, 3_074],
  ['pricing', 4, 22, 22, 3_942],
  ['pricing', 5, 27, 27, 5_036],
  ['two conditions', 9, 29, 29, 3_648],
  ['two conditions', 10, 32, 32, 4_142],
  ['two conditions', 11, 35, 35, 4_659],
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

/**
 * Compile a row that takes one definition by every piece, where conditions change the order of the pieces around it.
 * @param count - How many pieces bring the definition.
 * @returns How many places each cell reads that tells where declarations at the root of a row stand.
 */
function countToldPlaces(count: number): number[] {
  const flags = Array.from({ length: count }, (_, at) => `c${at}`);
  const schema = {
    type: 'object',
    properties: {
      ...Object.fromEntries(flags.map((flag) => [flag, number])),
      top: refer('piece'),
    },
    $defs: {
      piece: {
        type: ['object', 'null'],
        properties: { v: number },
        allOf: flags.map((flag) => ({
          controls: { active: `/${flag} === 1` },
          properties: {
            next: refer('piece'),
            rows: { type: 'array', items: refer('piece') },
          },
        })),
      },
    },
  };
  const compiled = compileGraph(buildGraphInput(blueprint(schema as AuthoredSchema)));
  if (typeof compiled === 'string') throw new Error(compiled);
  return [...compiled.facts.keys()].flatMap(
    ({ standingCells, slotReaders, walkedStandings, reads }) =>
      [...(standingCells ?? [])]
        .filter((cell) => !slotReaders?.has(cell) && !walkedStandings?.has(cell))
        .map((cell) => reads[cell].length),
  );
}

it('reads where the declarations around a row stand once for a group, and not for each declaration in it', () => {
  const [few, many] = [12, 24].map((count) => {
    const told = countToldPlaces(count);
    return {
      declarations: told.filter((places) => places === 1).length,
      groups: told.filter((places) => places > 1).length,
      places: told.reduce((sum, places) => sum + places, 0),
    };
  });
  expect(few.declarations).toBeGreaterThan(12);
  expect(many.groups).toBe(few.groups);
  expect(many.places / few.places).toBeLessThan(2.1);
});
