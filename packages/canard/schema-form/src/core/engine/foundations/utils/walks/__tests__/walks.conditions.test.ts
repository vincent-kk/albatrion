import { describe, expect, it } from 'vitest';

import type { Arrival, Piece, WalkGraph } from '../types/walkGraph';
import { walkAuthored } from '../walkAuthored';
import { walkSettings } from '../walkSettings';
import {
  isOpen,
  type OrderName,
  orderWritten,
  readSchema,
  type Schema,
  type Values,
  type Way,
} from './fixtures/writtenWays';

const WALKS: Readonly<
  Record<OrderName, (starts: readonly Way[], graph: WalkGraph<string>) => Iterable<Arrival<string>>>
> = {
  settings: (starts, graph) => walkSettings(starts, graph).values(),
  authored: (starts, graph) => walkAuthored(starts, graph, false).values(),
  names: (starts, graph) => walkAuthored(starts, graph, true).values(),
};

/** Take where each declaration stands from a walk, and check that what is told of the way to it leads there. */
function tellWays(walked: Iterable<Arrival<string>>, graph: WalkGraph<string>): Way[] {
  return [...walked].map(({ node, rank, hops, from, place }) => {
    if (from && place) {
      expect(graph.readPieces(from.node)).toContainEqual({ node, place });
      expect({ rank, hops }).toEqual({ rank: [...from.rank, ...place], hops: [...from.hops, 0] });
    } else if (from) {
      expect(graph.readTarget(from.node)).toBe(node);
      expect(rank).toEqual(from.rank);
      expect(hops).toEqual([...from.hops.slice(0, -1), from.hops.at(-1)! + (graph.isBareReference?.(from.node) ? 0 : 1)]);
    }
    return { node, rank, hops };
  });
}

/** Read a form as the walks do. The values may change between two walks, as they do while a form is open. */
function readGraph(form: Schema, read: () => Values): WalkGraph<string> {
  return {
    readTarget: (node) => readSchema(form, node).$ref,
    readPieces: (node) => {
      const { if: condition, controls, ...schema } = readSchema(form, node);
      const pieces: Piece<string>[] = [];
      const add = (at: string, ...place: readonly [number, number]) =>
        pieces.push({ node: `${node}/${at}`, place });
      schema.allOf?.forEach((_, index) => add(`allOf/${index}`, 1, index));
      for (const [name, { const: value }] of Object.entries(condition?.properties ?? {})) {
        if (schema.then && read()[name] === value) add('then', 2, 0);
        if (schema.else && read()[name] !== value) add('else', 2, 1);
      }
      const tag = controls?.discriminator ?? '';
      const isChosen = ({ properties }: Schema) =>
        [undefined, read()[tag]].includes(properties?.[tag]?.const);
      schema.oneOf?.forEach((piece, index) => isChosen(piece) && add(`oneOf/${index}`, 3, index));
      schema.anyOf?.forEach((piece, index) => isChosen(piece) && add(`anyOf/${index}`, 4, index));
      return pieces.filter((piece) => isOpen(form, piece.node, read()));
    },
  };
}

/** Walk to an address from the root of the form: each address begins with what the walk of the one above gives. */
function walkTo(
  form: Schema,
  graph: WalkGraph<string>,
  fields: readonly string[],
  values: Values,
  name: OrderName,
): Way[] {
  // A graph of its own, because some callers count what the walk reads.
  const read = readGraph(form, () => values);
  let ways = tellWays(WALKS[name]([{ node: '#', rank: [], hops: [0] }], graph), read);
  for (const field of fields)
    ways = tellWays(
      WALKS[name](
        ways.flatMap(({ node, rank, hops }) => {
          const index = Object.keys(readSchema(form, node).properties ?? {}).indexOf(field);
          const below = `${node}/properties/${field}`;
          return index >= 0 && isOpen(form, below, values)
            ? [{ node: below, rank: [...rank, 0, index], hops: [...hops, 0] }]
            : [];
        }),
        graph,
      ),
      read,
    );
  return ways;
}

/** Leave out what says nothing beside its reference; no order can tell it. */
const listStating = (form: Schema, ways: readonly Way[]) =>
  ways.filter(({ node }) => Object.keys(readSchema(form, node)).some((key) => key !== '$ref'));

/** Draw a form without circles: a definition refers to later ones only. */
function drawForm(draw: (size: number) => number): Schema {
  const count = 1 + draw(5);
  const drawPiece = (from: number, depth: number, isField = false): Schema => {
    const to = from + 1 + draw(count);
    const list = () => Array.from({ length: 1 + draw(3) }, () => drawPiece(from, depth - 1, isField));
    const names = draw(2) ? ['p', 'q'] : ['q', 'p'];
    const field = () => (isField || depth < 1 ? { title: 'leaf' } : drawPiece(from, 0, true));
    const kind = !isField && depth > 0 && draw(3) === 0 && { kind: { const: draw(3) } };
    const active = !isField && draw(3) === 0 && `./${'abc'[draw(3)]} === ${draw(2)}`;
    const isTagged = depth > 0 && draw(3) === 0;
    return {
      ...(to < count && draw(10) < 7 && { $ref: `#/$defs/D${to}` }),
      ...(draw(3) > 0 && { title: 't' }),
      ...((active || isTagged) && {
        controls: { ...(active && { active }), ...(isTagged && { discriminator: 'kind' }) },
      }),
      ...((kind || draw(3) === 0) && {
        properties: {
          ...kind,
          ...Object.fromEntries(names.slice(0, 1 + draw(2)).map((name) => [name, field()])),
        },
      }),
      ...(depth > 0 && draw(2) > 0 && { allOf: list() }),
      ...(depth > 0 &&
        draw(5) === 0 && {
          if: { properties: { ['abc'[draw(3)]]: { const: draw(2) } } },
          ...(draw(4) > 0 && { then: drawPiece(from, depth - 1, isField) }),
          ...(draw(3) > 0 && { else: drawPiece(from, depth - 1, isField) }),
        }),
      ...(depth > 0 && draw(4) === 0 && { oneOf: list() }),
      ...(depth > 0 && draw(4) === 0 && { anyOf: list() }),
    };
  };
  const { controls: _, ...root } = drawPiece(-1, 2);
  return {
    ...root,
    $defs: Object.fromEntries(Array.from({ length: count }, (_none, at) => [`D${at}`, drawPiece(at, 2)])),
  };
}

const ADDRESSES = [[], ['p'], ['q'], ['p', 'q']];

it.each<OrderName>(['settings', 'authored', 'names'])(
  'orders drawn addresses under changing conditions as writing out every way does: %s',
  (name) => {
    let state = 11;
    const draw = (size: number) => (state = (state * 48271) % 2147483647) % size;
    const seen = { addresses: 0, ways: 0, repeated: 0 };
    for (let round = 0; round < 120; round++) {
      const form = drawForm(draw);
      let values: Values = {};
      const graph = readGraph(form, () => values);
      for (let input = 0; input < 3; input++) {
        values = { a: draw(2), b: draw(2), c: draw(2), kind: draw(3) };
        for (const fields of ADDRESSES) {
          const written = orderWritten(form, fields, values, name);
          const text = `${fields.join('/')} ${JSON.stringify(values)} ${JSON.stringify(form)}`;
          expect(listStating(form, walkTo(form, graph, fields, values, name)), text).toEqual(
            listStating(form, written.order),
          );
          seen.addresses += written.ways > 0 ? 1 : 0;
          seen.ways += written.ways;
          seen.repeated += written.ways - written.order.length;
        }
      }
    }
    // Most addresses hold something, and many ways lead to a declaration that another one brings too.
    expect(seen.addresses).toBeGreaterThan(500);
    expect(seen.repeated / seen.ways).toBeGreaterThan(0.3);
  },
);

describe('a declaration that conditions bring', () => {
  const [D, title] = [{ $ref: '#/$defs/D' }, 't'];
  const active = (name: string) => ({ controls: { active: `./${name} === 1` } });
  const [q, both] = [{ title }, { p: { title }, q: { title } }];
  const closing = { allOf: [{ ...D, title }, { title }, D], $defs: { D: { title, ...active('a') } } };
  const turning = { allOf: [{ ...D, ...active('a') }, { title }, { ...D, ...active('b') }], $defs: { D: { title } } };
  const chosen = { if: { properties: { a: { const: 1 } } }, then: D, else: { ...D, title }, $defs: { D: { title } } };
  const tagged = {
    controls: { discriminator: 'kind' },
    anyOf: [{ ...D, properties: { kind: { const: 1 } } }, { title }, { ...D, properties: { kind: { const: 2 } } }],
    $defs: { D: { title } },
  };
  it.each<[string, Schema, string[], Values, OrderName, string[]]>([
    ['stands at its last open way', turning, [], { a: 1, b: 0 }, 'settings', ['#/$defs/D', '#/allOf/0', '#/allOf/1']],
    ['stands at another way once a later one opens', turning, [], { a: 1, b: 1 }, 'settings', ['#/allOf/0', '#/allOf/1', '#/$defs/D', '#/allOf/2']],
    ['stands at its first open way', turning, [], { a: 0, b: 1 }, 'authored', ['#/allOf/1', '#/allOf/2', '#/$defs/D']],
    ['closes what stands beside every reference to it', closing, [], { a: 0 }, 'settings', ['#/allOf/1']],
    ['comes by `else` with what stands beside the reference', chosen, [], { a: 0 }, 'settings', ['#/$defs/D', '#/else']],
    ['comes by `then`', chosen, [], { a: 1 }, 'settings', ['#/$defs/D']],
    ['comes by the branch of its tag', tagged, [], { kind: 1 }, 'settings', ['#/$defs/D', '#/anyOf/0', '#/anyOf/1']],
    ['comes by another branch', tagged, [], { kind: 2 }, 'settings', ['#/anyOf/1', '#/$defs/D', '#/anyOf/2']],
    [
      'gives a field the settings of its last open way',
      { allOf: [{ properties: both, ...active('a') }, { ...D, properties: { q } }], $defs: { D: { properties: both } } },
      ['q'], { a: 1 }, 'settings',
      ['#/allOf/0/properties/q', '#/$defs/D/properties/q', '#/allOf/1/properties/q'],
    ],
    [
      'has its fields after the ones beside the reference where the first type is looked for',
      { ...D, properties: { q }, $defs: { D: { properties: { q } } } },
      ['q'], {}, 'authored', ['#/properties/q', '#/$defs/D/properties/q'],
    ],
    [
      'has the fields of its pieces before the ones of the pieces beside the reference',
      { ...D, allOf: [{ properties: { q } }], $defs: { D: { allOf: [{ properties: { q } }] } } },
      ['q'], {}, 'authored', ['#/$defs/D/allOf/0/properties/q', '#/allOf/0/properties/q'],
    ],
    [
      'gives its names before the ones beside the reference',
      { ...D, properties: { q }, $defs: { D: { properties: { q } } } },
      ['q'], {}, 'names', ['#/$defs/D/properties/q', '#/properties/q'],
    ],
  ])('%s', (_, form, fields, values, name, nodes) => {
    const read = (ways: readonly Way[]) =>
      listStating(form, ways).flatMap(({ node }) => (node === '#' ? [] : [node]));
    expect(read(orderWritten(form, fields, values, name).order)).toEqual(nodes);
    expect(read(walkTo(form, readGraph(form, () => values), fields, values, name))).toEqual(nodes);
  });
});

it.each<OrderName>(['settings', 'authored', 'names'])(
  'reads the pieces of a declaration once where two of one rank refer to the next level: %s',
  (name) => {
    const levels = Array.from({ length: 11 }, (_, at) => {
      const next = { allOf: [{ $ref: `#/$defs/A${at + 1}` }] };
      return at < 10
        ? { [`A${at}`]: { $ref: `#/$defs/B${at}`, ...next }, [`B${at}`]: next }
        : { A10: { title: 'end' } };
    });
    const form: Schema = { $ref: '#/$defs/A0', $defs: Object.assign({}, ...levels) };
    const graph = readGraph(form, () => ({}));
    const asked: string[] = [];
    const readPieces = (node: string) => {
      asked.push(node);
      return graph.readPieces(node);
    };
    const ways = walkTo(form, { ...graph, readPieces }, [], {}, name);
    expect(asked).toHaveLength(ways.length);
    expect(new Set(asked).size).toBe(ways.length);
  },
);
