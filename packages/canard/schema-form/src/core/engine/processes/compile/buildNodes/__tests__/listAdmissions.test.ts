import { expect, it } from 'vitest';

import type {
  BlueprintGate,
  OpenAlternative,
} from '../../../../structures/blueprint';
import { listAdmissions } from '../utils/children/populateNodeChildren/listAdmissions';

/** An open branch gives a container's children when all that applies in it takes the container. */

const gate = (name: string): BlueprintGate => ({
  kind: 'active',
  schemaPath: name,
  hostEdges: [],
  condition: name,
});
const [a, b, c] = ['a', 'b', 'c'].map(gate);
type Place = Partial<
  Pick<OpenAlternative, 'types' | 'groups' | 'pieces' | 'around'>
>;
const branch = (place: Place = {}): OpenAlternative => ({
  groups: [],
  pieces: [],
  ...place,
});
const piece = (gates: BlueprintGate[], types: OpenAlternative['types']) => ({
  gates,
  types,
  groups: [],
});
/** Each way with the names of its conditions, the refused ones with a `!`. */
const list = (
  place: OpenAlternative | undefined,
  gates: BlueprintGate[] = [],
) =>
  listAdmissions({ branch: place, gates }, 'object').map((way) =>
    way
      .map(({ schemaPath, isNegated }) => (isNegated ? '!' : '') + schemaPath)
      .join(' '),
  );

const barred = branch({ types: ['null'] });
const chosen = branch({ pieces: [piece([a], ['null'])] });
it.each<[string, OpenAlternative | undefined, BlueprintGate[], string[]]>([
  ['no branch', undefined, [a], ['a']],
  ['a branch of any type', branch(), [], ['']],
  ['a branch of its type', branch({ types: ['object', 'null'] }), [], ['']],
  ['a branch of another type', barred, [], []],
  ['a group of other types', branch({ groups: [[barred, barred]] }), [], []],
  [
    'a group with one of its type',
    branch({ groups: [[barred, branch()]] }),
    [],
    [''],
  ],
  ['a branch inside another one', branch({ around: barred }), [], []],
  ['a chosen piece', chosen, [], ['!a']],
  [
    'a chosen piece of the type',
    branch({ pieces: [piece([a], ['object'])] }),
    [],
    [''],
  ],
  ['the chosen piece itself', chosen, [a], []],
  [
    'a piece chosen by two conditions',
    branch({ pieces: [piece([a, b], ['null'])] }),
    [],
    ['!a', 'a !b'],
  ],
  [
    'two chosen pieces',
    branch({ pieces: [piece([a], ['null']), piece([b], ['null'])] }),
    [],
    ['!a !b'],
  ],
  [
    'two pieces of one condition',
    branch({ pieces: [piece([a], ['null']), piece([a], ['null'])] }),
    [],
    ['!a'],
  ],
  [
    'two alternatives with a chosen piece each',
    branch({ groups: [[chosen, branch({ pieces: [piece([b], ['null'])] })]] }),
    [c],
    ['c !a', 'c a !b'],
  ],
])('gives the children of %s', (_, place, gates, ways) => {
  expect(list(place, gates)).toEqual(ways);
});

it('counts a refused piece as not chosen while nothing is decided', () => {
  const [[refused]] = listAdmissions({ branch: chosen, gates: [] }, 'object');
  expect(refused).toMatchObject({ isNegated: true, isAssumed: true });
  const [, [held]] = listAdmissions(
    { branch: branch({ pieces: [piece([a, b], ['null'])] }), gates: [] },
    'object',
  );
  expect(held.isAssumed).toBeUndefined();
});
