import { expect, it } from 'vitest';

import type {
  BlueprintGate,
  ChosenPiece,
  OpenAlternative,
} from '../../../../structures/blueprint';
import { listChildGates } from '../utils/children/populateNodeChildren/listChildGates';

/** An open branch gives a container's children when all that applies in it takes the container. */

const gate = (name: string): BlueprintGate => ({
  kind: 'active',
  schemaPath: name,
  hostEdges: [],
  condition: name,
});
const [a, b, c] = ['a', 'b', 'c'].map(gate);
const branch = (place: Partial<OpenAlternative> = {}): OpenAlternative => ({
  groups: [],
  pieces: [],
  ...place,
});
const piece = (
  gates: BlueprintGate[],
  types: OpenAlternative['types'],
  place: Partial<OpenAlternative> = {},
): ChosenPiece => ({ ...branch({ ...place, types }), gates });
/** Spell conditions that all hold; refused ones have a `!`, and the lists of a joined one stand in brackets. */
const spell = (gates: readonly BlueprintGate[]): string =>
  gates
    .map((each) =>
      each.kind === 'ways'
        ? `(${each.condition.lists.map(spell).join(' | ')})`
        : (each.isRefused ? '!' : '') +
          (each.isNegated ? 'else ' : '') +
          each.schemaPath,
    )
    .join(' ');
const createContext = () => ({ gateWays: new Map(), verdicts: new WeakMap() });
const list = (
  place: OpenAlternative | undefined,
  gates: BlueprintGate[] = [],
  context = createContext(),
) => listChildGates(context, { branch: place, gates }, 'object');
const read = (...input: Parameters<typeof list>) => {
  const gates = list(...input);
  return gates && spell(gates);
};

const barred = branch({ types: ['null'] });
const chosen = branch({ pieces: [piece([a], ['null'])] });
it.each<
  [string, OpenAlternative | undefined, BlueprintGate[], string | undefined]
>([
  ['no branch', undefined, [a], 'a'],
  ['a branch of any type', branch(), [], ''],
  ['a branch of its type', branch({ types: ['object', 'null'] }), [], ''],
  ['a branch of another type', barred, [], undefined],
  [
    'a group of other types',
    branch({ groups: [[barred, barred]] }),
    [],
    undefined,
  ],
  [
    'a group with one of its type',
    branch({ groups: [[barred, branch()]] }),
    [],
    '',
  ],
  ['a branch inside another one', branch({ around: barred }), [], undefined],
  ['a chosen piece', chosen, [], '(!a)'],
  [
    'a chosen piece of the type',
    branch({ pieces: [piece([a], ['object'])] }),
    [],
    '',
  ],
  [
    'the chosen piece itself',
    piece([a], ['null'], { around: chosen }),
    [a],
    undefined,
  ],
  [
    'a piece chosen by three conditions',
    branch({ pieces: [piece([a, b, c], ['null'])] }),
    [],
    '((!a | a (!b | b !c)))',
  ],
  [
    'a piece in an else',
    branch({ pieces: [piece([{ ...a, isNegated: true }], ['null'])] }),
    [],
    '(!else a)',
  ],
  [
    'two chosen pieces',
    branch({ pieces: [piece([a], ['null']), piece([b], ['null'])] }),
    [],
    '(!a !b)',
  ],
  [
    'two alternatives with a chosen piece each',
    branch({ groups: [[chosen, branch({ pieces: [piece([b], ['null'])] })]] }),
    [c],
    'c ((!a | !b))',
  ],
  [
    'a choice inside a chosen piece',
    branch({
      pieces: [
        piece([a], undefined, {
          groups: [[branch({ pieces: [piece([b], ['null'])] }), barred]],
        }),
      ],
    }),
    [],
    '((!a | a !b))',
  ],
])('gives the children of %s', (_, place, gates, conditions) => {
  expect(read(place, gates)).toEqual(conditions);
});

it('asks one condition for all children of a branch, behind the conditions of the branch', () => {
  const context = createContext();
  const places = [chosen, piece([b], ['object'], { around: chosen })];
  const [own, inPiece] = [
    list(places[0], [c], context)!,
    list(places[1], [c, b], context)!,
  ];
  expect([own, inPiece].map(spell)).toEqual(['c (!a)', 'c b (!a)']);
  const [first, second] = [own.at(-1)!, inPiece.at(-1)!];
  expect(first.condition).toBe(second.condition);
  expect(first).toMatchObject({ isAssumed: true, condition: { after: [c] } });
});
