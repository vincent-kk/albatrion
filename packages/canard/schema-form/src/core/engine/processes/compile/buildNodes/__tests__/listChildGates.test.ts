import { expect, it } from 'vitest';

import type {
  BlueprintGate,
  BranchWay,
  ChosenPiece,
  OpenAlternative,
} from '../../../../structures/blueprint';
import type { BroughtDeclaration } from '../../types/verdict';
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
): ChosenPiece => ({ gates, place: branch({ ...place, types }) });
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
const createContext = () => ({
  gateWays: new Map(),
  admissions: new WeakMap(),
  fragments: [],
});

/** A way to a declaration: what holds it, the conditions of the way and what the way means for its children. */
interface Lead extends Omit<BranchWay, 'isHeld'> {
  from?: BroughtDeclaration;
  gates?: BlueprintGate[];
}
/** Create a declaration that some ways bring; its own conditions say which one is told from another. */
const declare = (gates: BlueprintGate[], leads?: Lead[]): BroughtDeclaration => {
  const fragmentId = count++;
  return {
    gates,
    schemaPath: '#' + fragmentId,
    fragmentId,
    ways: (leads ?? [{}]).map((lead) => ({
      holderId: lead.from?.fragmentId ?? -1,
      gates: lead.gates ?? [],
    })),
    branch: leads?.map(({ from, opens, chosen }) => ({
      isHeld: from !== undefined,
      opens,
      chosen,
    })),
  };
};
let count = 0;
const field = declare([]);
const under = (...gates: BlueprintGate[]) => declare(gates);
/** The branch itself, on one way under the conditions of a field. */
const open = (opens: OpenAlternative, from = field) =>
  declare(from.gates.slice(), [{ from, opens }]);
const list = (
  declaration: BroughtDeclaration,
  others: BroughtDeclaration[] = [],
  context = createContext(),
) =>
  listChildGates(
    context,
    new Map(
      [field, declaration, ...others].map((each) => [each.fragmentId, each]),
    ),
    declaration,
    'object',
  );
const read = (...input: Parameters<typeof list>) => {
  const gates = list(...input);
  return gates && spell(gates);
};

const barred = branch({ types: ['null'] });
const chosen = branch({ pieces: [piece([a], ['null'])] });
const alsoChosen = branch({ pieces: [piece([b], ['null'])] });
it.each<[string, OpenAlternative, string | undefined]>([
  ['any type', branch(), ''],
  ['its type', branch({ types: ['object', 'null'] }), ''],
  ['another type', barred, undefined],
  ['a group of other types', branch({ groups: [[barred, barred]] }), undefined],
  [
    'a group with one of its type',
    branch({ groups: [[barred, branch()]] }),
    '',
  ],
  ['a chosen piece', chosen, '(!a)'],
  [
    'a chosen piece of the type',
    branch({ pieces: [piece([a], ['object'])] }),
    '',
  ],
  [
    'a piece chosen by three conditions',
    branch({ pieces: [piece([a, b, c], ['null'])] }),
    '((!a | a (!b | b !c)))',
  ],
  [
    'a piece in an else',
    branch({ pieces: [piece([{ ...a, isNegated: true }], ['null'])] }),
    '(!else a)',
  ],
  [
    'two chosen pieces',
    branch({ pieces: [piece([a], ['null']), piece([b], ['null'])] }),
    '(!a !b)',
  ],
  [
    'two alternatives with a chosen piece each',
    branch({ groups: [[chosen, alsoChosen]] }),
    '((!a | !b))',
  ],
  [
    'a choice inside a chosen piece',
    branch({ pieces: [piece([a], undefined, { groups: [[alsoChosen, barred]] })] }),
    '((!a | a !b))',
  ],
])('gives the children of a branch of %s', (_, place, conditions) => {
  expect(read(open(place))).toEqual(conditions);
});

it('gives the children of a declaration outside every branch under its own conditions', () => {
  expect(read(under(a))).toBe('a');
});

it('gives no children inside a branch, or as a chosen piece, that does not take the container', () => {
  const outer = open(barred);
  expect(read(open(branch(), outer), [outer])).toBeUndefined();
  const around = open(chosen);
  const own = declare([a], [{ from: around, gates: [a], chosen: barred }]);
  expect(read(own, [around])).toBeUndefined();
});

it('asks one condition for all children of a branch, behind the conditions of the branch', () => {
  const context = createContext();
  const holder = under(c);
  const around = open(chosen, holder);
  const inside = declare([c, b], [
    { from: around, gates: [b], chosen: branch({ types: ['object'] }) },
  ]);
  const others = [holder, around];
  const [own, inPiece] = [
    list(around, others, context)!,
    list(inside, others, context)!,
  ];
  expect([own, inPiece].map(spell)).toEqual(['c (!a)', 'c b (!a)']);
  const [first, second] = [own.at(-1)!, inPiece.at(-1)!];
  expect(first.condition).toBe(second.condition);
  expect(first).toMatchObject({ isAssumed: true, condition: { after: [c] } });
});

it('asks the branches of each way alone when several ways bring a declaration', () => {
  const [first, second] = [under(b), under(c)];
  // One branch by two ways asks once, whichever way is open.
  const twice = declare([], [
    { from: first, opens: chosen },
    { from: second, opens: chosen },
  ]);
  expect(read(twice, [first, second])).toBe('(b | c) (!a)');
  const around = open(chosen, first);
  const beside = declare([], [{ from: around }, { from: second }]);
  expect(read(beside, [first, around, second])).toBe('(b (!a) | c)');
  // A way through a branch that never takes the container opens nothing.
  const closed = open(barred, first);
  const left = declare([], [{ from: closed }, { from: second }]);
  expect(read(left, [first, closed, second])).toBe('c');
  const other = open(alsoChosen);
  const both = declare([], [{ from: open(chosen) }, { from: other }]);
  expect(read(both, [other])).toBe('(!b)');
});
