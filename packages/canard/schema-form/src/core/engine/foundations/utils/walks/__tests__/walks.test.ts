import { describe, expect, it } from 'vitest';

import type { WalkGraph } from '../types/walkGraph';
import { walkAuthored } from '../walkAuthored';
import { walkSettings } from '../walkSettings';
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
  return { all, settings, authored, back, forth: count.asked - back };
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
    const { all, settings, authored } = walkAll(definitions);
    const expected = orderWrittenOut(all, 'P');
    ways += expected.ways;
    repeated += expected.ways - expected.settings.length;
    const text = JSON.stringify(definitions);
    expect(settings, text).toEqual(listStating(all, expected.settings));
    expect(authored, text).toEqual(listStating(all, expected.authored));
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
    expect(walkSettings(START, graph).get('D')).toEqual({ node: 'D', rank: [1, 2], hops: [0, 2] });
    expect(walkAuthored(START, graph, false).get('D')).toEqual({ node: 'D', rank: [1, 0], hops: [0, 1] });
  });

  it('comes before the declaration that refers to it where fields are laid out', () => {
    const { graph } = read({ P: { ...D, title }, D: { title } });
    expect([...walkAuthored(START, graph, true).keys()]).toEqual(['D', 'P']);
    expect([...walkAuthored(START, graph, false).keys()]).toEqual(['P', 'D']);
  });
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
    'two pieces that take one definition': [2.2, (n) => chain(n, (_, next) => ({ allOf: [next(1), next(1)] }))],
    'a reference and a piece to the next one': [4.2, (n) => chain(n, (_, next) => ({ ...next(1), allOf: [next(1)] }))],
    'a reference to the next, a piece to the one after': [4.2, (n) => chain(n, (_, next) => ({ ...next(1), allOf: [next(2)] }))],
    'side by side at one index': [2.2, (n) => ({
      P: { $ref: 'A0' },
      ...Object.fromEntries(Array.from({ length: n + 1 }, (_, at) => [
        [`A${at}`, at < n ? { $ref: `B${at}`, allOf: [{ $ref: `A${at + 1}` }] } : { title: 'end' }],
        [`B${at}`, at < n ? { allOf: [{ $ref: `A${at + 1}` }] } : { title: 'end' }],
      ]).flat()),
    })],
    'a reference to the next, pieces to all later ones': [8.5, (n) => chain(n, (at, next) => ({ ...next(1), allOf: Array.from({ length: n - at }, (_, by) => next(by + 1)) }))],
  };
  it.each(Object.entries(FAMILIES))('%s', (_, [limit, make]) => {
    const [few, many] = [20, 40].map((levels) => walkAll(make(levels)));
    expect(many.back / few.back).toBeLessThan(limit);
    expect(many.forth / few.forth).toBeLessThan(limit);
  });
});
