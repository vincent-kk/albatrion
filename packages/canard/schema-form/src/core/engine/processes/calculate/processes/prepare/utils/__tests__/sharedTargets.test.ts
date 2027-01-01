import { expect, it } from 'vitest';

import type { AuthoredSchema } from '@/schema-form/core/engine/foundations/types/jsonSchema';
import { blueprint } from '@/schema-form/core/engine/processes/compile';

import { buildGraphInput } from '../buildGraphInput';
import { compileGraph } from '../compileGraph';

const number = { type: 'number' };
/** Pieces that all bring the rows of `p` by the same definition, each while its condition holds. */
const share = (pieces: number, beside: (piece: number) => object) => ({
  type: 'object',
  properties: { kind: number, p: { type: 'array' } },
  allOf: Array.from({ length: pieces }, (_, piece) => ({
    controls: { active: `./kind === ${piece}` },
    properties: {
      p: { type: 'array', items: { $ref: '#/$defs/D', ...beside(piece) } },
    },
  })),
  $defs: { D: { type: 'object', properties: { x: number } } },
});
/** Count the declarations of the field `x` of a row, one list for each template that has it. */
const countDeclarations = (schema: object): number[] => {
  const compiled = compileGraph(buildGraphInput(blueprint(schema as AuthoredSchema)));
  if (typeof compiled === 'string') throw new Error(compiled);
  return [...compiled.facts.values()].flatMap((fields) =>
    fields.flatMap(({ edge }) => (edge.name === 'x' ? [edge.contributions.length] : [])),
  );
};

it.each<[string, (piece: number) => object, number[]]>([
  ['nothing', () => ({}), [1]],
  ['a title', (piece) => ({ title: `row ${piece}` }), [1]],
  ['a field', (piece) => ({ properties: { [`y${piece}`]: number } }), [1]],
  ['an `active` that is no condition', () => ({ controls: { active: true } }), [1]],
  ['a condition of the row', (piece) => ({ controls: { active: `./x !== ${piece}` } }), [1]],
])(
  'counts a definition once at the root of a template however many references lead there, with %s beside each',
  (_, beside, expected) => {
    for (const count of [8, 24])
      expect(countDeclarations(share(count, beside))).toEqual(expected);
  },
);
