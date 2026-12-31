import { describe, expect, it } from 'vitest';

import type { WalkGraph } from '../types/walkGraph';
import { walkAuthored } from '../walkAuthored';
import { walkSettings } from '../walkSettings';
import { walkWritten } from '../walkWritten';
import { orderWrittenOut, type Written } from './fixtures/writtenOut';

type Pieces = Written['pieces'];
/** What a schema says: a name, `$ref` and pieces by `allOf`. */
interface Drawn {
  $ref?: string;
  title?: string;
  allOf?: Drawn[];
  oneOf?: Drawn[];
}

/** Read definitions into declarations by address; `count` gains what a walk asks. */
function read(definitions: Readonly<Record<string, Drawn>>) {
  const all = new Map<string, Written>();
  const visit = (name: string, { $ref, title, ...schema }: Drawn): string => {
    const list = (keyword: 'allOf' | 'oneOf', rank: number): Pieces =>
      (schema[keyword] ?? []).map((piece, index) => ({
        name: visit(`${name}/${keyword}/${index}`, piece),
        place: [rank, index] as const,
      }));
    const pieces = [...list('allOf', 1), ...list('oneOf', 3)];
    const states = title !== undefined || pieces.length > 0;
    all.set(name, { name, ...($ref && { target: $ref }), states, pieces });
    return name;
  };
  for (const [name, schema] of Object.entries(definitions)) visit(name, schema);
  const count = { asked: 0 };
  const graph: WalkGraph<string> = {
    readTarget: (name) => {
      count.asked++;
      return all.get(name)!.target;
    },
    readPieces: (name) => {
      const { pieces } = all.get(name)!;
      count.asked += 1 + pieces.length;
      return pieces.map(({ name: node, place }) => ({ node, place }));
    },
    isBareReference: (name) => !all.get(name)!.states,
  };
  return { all, graph, count };
}
const START = [{ node: 'P', rank: [], hops: [0] }];
/** The declarations that say something beside a reference; no order can tell the others. */
const listStating = (all: ReadonlyMap<string, Written>, names: Iterable<string>) =>
  [...names].filter((name) => all.get(name)!.states);
const walkAll = (definitions: Readonly<Record<string, Drawn>>) => {
  const { all, graph, count } = read(definitions);
  const settings = listStating(all, walkSettings(START, graph).keys());
  const back = count.asked;
  const authored = listStating(all, walkAuthored(START, graph, false).keys());
  const forth = count.asked - back;
  const written = [...walkWritten(START, graph).keys()];
  return { all, settings, authored, written, back, forth };
};

it('orders the declarations of drawn addresses as writing out every way does', () => {
  let state = 5;
  const draw = (size: number) =>
    (state = (state * 48271) % 2147483647) % size;
  let [ways, repeated] = [0, 0];
  for (let round = 0; round < 4000; round++) {
    const names = ['P', ...'ABCDE'.slice(0, 1 + draw(5))];
    const drawPiece = (from: number, depth: number): Drawn => {
      const to = from + 1 + draw(names.length);
      const list = () => Array.from({ length: 1 + draw(3) }, () => drawPiece(from, depth - 1));
      return {
        ...(to < names.length && draw(4) > 0 && { $ref: names[to] }),
        ...(draw(2) > 0 && { title: 't' }),
        ...(depth > 0 && draw(2) > 0 && { allOf: list() }),
        ...(depth > 0 && draw(4) === 0 && { oneOf: list() }),
      };
    };
    const definitions = Object.fromEntries(names.map((name, at) => [name, drawPiece(at, 2)]));
    const { all, settings, authored, written } = walkAll(definitions);
    const expected = orderWrittenOut(all, 'P');
    ways += expected.ways;
    repeated += expected.ways - expected.settings.length;
    const text = JSON.stringify(definitions);
    expect(settings, text).toEqual(listStating(all, expected.settings));
    expect(authored, text).toEqual(listStating(all, expected.authored));
    // One that only refers is told apart here: its reference is shown.
    expect(written, text).toEqual(expected.written);
  }
  // Most ways lead to a declaration that another one brings too.
  expect(repeated / ways).toBeGreaterThan(0.3);
});

describe('a declaration that several ways bring', () => {
  const [D, title] = [{ $ref: 'D' }, 't'];
  it.each<[string, Record<string, Drawn>, string[], string[]]>([
    ['wins over what stands between them by its last way, and stands first by its first', { P: { allOf: [D, { title }, D] }, D: { title } }, ['P', 'P/allOf/1', 'D'], ['P', 'D', 'P/allOf/1']],
    ['can come again below what stands beside its reference', { P: { ...D, title, allOf: [D] }, D: { title } }, ['P', 'D'], ['P', 'D']],
    ['shares the place of a piece with the piece beside its reference', { P: { ...D, allOf: [{ title }, {}] }, D: { allOf: [{}, { title }] } }, ['D', 'P', 'P/allOf/0', 'D/allOf/1'], ['P', 'D', 'P/allOf/0', 'D/allOf/1']],
    ['is entered again while its pieces are followed, and brings them to an earlier place', { P: { ...D, allOf: [D, { title }] }, D: { allOf: [{}, {}, { title }] } }, ['P', 'D', 'P/allOf/1', 'D/allOf/2'], ['P', 'D', 'D/allOf/2', 'P/allOf/1']],
  ])('%s', (_, definitions, settings, authored) => {
    const { all, ...walked } = walkAll(definitions);
    expect(walked).toMatchObject({ settings, authored });
    const written = orderWrittenOut(all, 'P');
    expect(listStating(all, written.settings)).toEqual(settings);
    expect(listStating(all, written.authored)).toEqual(authored);
  });

  it('has the rank and the references of the way that counts', () => {
    const { graph } = read({ P: { allOf: [D, { title }, { $ref: 'E' }] }, E: { ...D, title }, D: { title } });
    // The pieces of `P` say nothing but `$ref`, so following these is not counted; `E` says something.
    const last = walkSettings(START, graph).get('D')!;
    expect(last).toMatchObject({ node: 'D', rank: [1, 2], hops: [0, 1] });
    const first = walkAuthored(START, graph, false).get('D')!;
    expect(first).toMatchObject({ node: 'D', rank: [1, 0], hops: [0, 0] });
    // The way back: by a reference from `E`, which the third piece brings, and by one from the first piece.
    const list = ({ node, place, from }: typeof last): unknown[] => [[node, place], ...(from ? list(from) : [])];
    expect(list(last)).toEqual([['D', undefined], ['E', undefined], ['P/allOf/2', [1, 2]], ['P', undefined]]);
    expect(list(first)).toEqual([['D', undefined], ['P/allOf/0', [1, 0]], ['P', undefined]]);
  });

  it('comes before the declaration that refers to it where fields are laid out', () => {
    const { graph } = read({ P: { ...D, title }, D: { title } });
    expect([...walkAuthored(START, graph, true).keys()]).toEqual(['D', 'P']);
    expect([...walkAuthored(START, graph, false).keys()]).toEqual(['P', 'D']);
  });
});

it('keeps arrivals that nothing tells apart as they are given, whatever arrives at other ranks', () => {
  const graph: WalkGraph<number> = { readTarget: () => undefined, readPieces: () => [] };
  // The ranks and references of a row that five references bring; 8, 13 and 14 differ in nothing.
  const arrivals = (
    [
      [0, '1,0,0,1,0,0', '0,0,0,0'], [2, '1,0,0,1,0,0', '0,0,0,1'],
      [3, '1,0,0,1,0,0,1,0', '0,0,0,1,0'], [4, '1,0,3,0,0,0,0,0', '0,0,0,0,0'],
      [5, '1,0,3,0,0,0,0,0', '0,0,0,0,0'], [6, '1,0,3,0,0,0,0,0', '0,0,0,0,1'],
      [7, '1,0,3,0,0,0,0,0,1,0', '0,0,0,0,1,0'], [8, '1,0,4,1,0,0,0,0', '0,0,0,0,0'],
      [9, '1,0,3,1,1,0,0,0,0,0', '0,0,0,0,0,0'], [10, '1,0,3,1,1,0,0,0,0,0,1,0', '0,0,0,0,0,0,0'],
      [12, '1,0,0,1,0,0', '0,0,0,0'], [13, '1,0,4,1,0,0,0,0', '0,0,0,0,0'],
      [14, '1,0,4,1,0,0,0,0', '0,0,0,0,0'], [15, '1,0,4,1,0,0,0,0', '0,0,0,0,1'],
      [16, '1,0,4,1,0,0,0,0,1,0', '0,0,0,0,1,0'], [17, '1,0,4,1,0,0,0,0,1,0', '0,0,0,0,0,0'],
    ] as const
  ).map(([node, rank, hops]) => ({ node, rank: rank.split(',').map(Number), hops: hops.split(',').map(Number) }));
  const written = [...walkAuthored(arrivals, graph, false).keys()];
  expect(written).toEqual([0, 12, 2, 3, 4, 5, 6, 7, 9, 10, 8, 13, 14, 15, 16, 17]);
  const settings = [...walkSettings(arrivals, graph).keys()];
  expect(settings.filter((node) => [8, 13, 14].includes(node))).toEqual([14, 13, 8]);
});

describe('the work of a walk follows the declarations and not the ways', () => {
  const chain = (levels: number, lead: (at: number, next: (by: number) => Drawn) => Drawn) =>
    Object.fromEntries(
      Array.from({ length: levels + 1 }, (_, at) => [
        at === 0 ? 'P' : `D${at}`,
        at === levels
          ? { title: 'end' }
          : lead(at, (by) => ({ $ref: `D${Math.min(levels, at + by)}` })),
      ]),
    );
  // Twice the levels cost at most this many times the work: straight, by the square, and by the square of twice the pieces.
  const FAMILIES: Readonly<Record<string, readonly [number, (levels: number) => Record<string, Drawn>]>> = {
    'two pieces that take one definition': [2.2, (size) => chain(size, (_, next) => ({ allOf: [next(1), next(1)] }))],
    'a reference and a piece to the next one': [4.2, (size) => chain(size, (_, next) => ({ ...next(1), allOf: [next(1)] }))],
    'a reference to the next, a piece to the one after': [4.2, (size) => chain(size, (_, next) => ({ ...next(1), allOf: [next(2)] }))],
    'side by side at one index': [2.2, (size) => ({
      P: { $ref: 'A0' },
      ...Object.fromEntries(Array.from({ length: size + 1 }, (_, at) => [
        [`A${at}`, at < size ? { $ref: `B${at}`, allOf: [{ $ref: `A${at + 1}` }] } : { title: 'end' }],
        [`B${at}`, at < size ? { allOf: [{ $ref: `A${at + 1}` }] } : { title: 'end' }],
      ]).flat()),
    })],
    'a reference to the next, pieces to all later ones': [8.5, (size) => chain(size, (at, next) => ({ ...next(1), allOf: Array.from({ length: size - at }, (_, by) => next(by + 1)) }))],
  };
  it.each(Object.entries(FAMILIES))('%s', (_, [limit, make]) => {
    const [few, many] = [20, 40].map((levels) => walkAll(make(levels)));
    expect(many.back / few.back).toBeLessThan(limit);
    expect(many.forth / few.forth).toBeLessThan(limit);
  });
});
