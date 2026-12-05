import { expect, it } from 'vitest';

import type { Equation } from '../types/equation';
import type { LoadProtection } from '../../types/sourceState';
import { readLoadProtectionToken } from '../utils/graph/settleLayout/relations/readLoadProtectionToken';
import { openLayoutRelation } from '../utils/graph/settleLayout/relations/openLayoutRelation';
import { EquationTable } from '../utils/graph/settleLayout/relations/EquationTable';
import type { LayoutRelation } from '../utils/graph/settleLayout/relations/layoutRelation';
import { patchLayoutRelation } from '../utils/graph/settleLayout/relations/patchLayoutRelation';
import { settleEquations } from '../utils/graph/settleEquations';
import { makeSolveInput } from './makeSolveInput';

it('replaces an earlier edge when a retained reader changes its bound input', () => {
  const { root, equations } = settleEquations(
    makeSolveInput(
      {
        type: 'object',
        properties: {
          a: { type: 'number', controls: { derived: '1' } },
          b: { type: 'number', controls: { derived: '../a' } },
          c: { type: 'number', controls: { derived: '2' } },
        },
      },
      {},
    ),
    false,
  );
  const [first, reader, last] = equations;
  if (reader.kind !== 'derived') throw new Error('Expected a derived reader');
  const previous: LayoutRelation = {
    ...patchLayoutRelation(undefined, equations, root, [], undefined),
    hasGates: false,
    hasLoadIncidences: false,
    equations,
    occurrences: new EquationTable(equations),
    trimmed: [],
    componentEntries: [0, 1, 2],
    isReverseIndependent: false,
    components: [[0], [1], [2]],
    reverseComponents: [[2], [0], [1]],
  };
  expect(previous.edges).toEqual([[], [0], []]);
  const moved: Equation = {
    ...reader,
    rule: { ...reader.rule, reads: ['/c'] },
  };
  const current = patchLayoutRelation(
    previous,
    [first, moved, last],
    root,
    [],
    undefined,
  );
  expect(current.readerIds).toEqual(previous.readerIds);
  expect(current.edges).toEqual([[], [2], []]);
  expect(current.readers).toEqual([[], [], [1]]);
});

it('shares the two adjacency views when every row is empty', () => {
  const { root, equations } = settleEquations(
    makeSolveInput({ type: 'number', controls: { derived: '1' } }, 0),
    false,
  );
  const relation = patchLayoutRelation(undefined, equations, root, [], undefined);
  expect(relation.edges).toEqual([[]]);
  expect(relation.edges).toBe(relation.readers);
});

it('retains a gated relation while discovery keeps the exact load protection', () => {
  const seed = makeSolveInput({
    type: 'object',
    properties: {
      show: { type: 'boolean' },
      value: { type: 'number', controls: { active: '../show', derived: '3' } },
    },
  }, { show: true });
  const owner = {};
  const load: LoadProtection = { scopes: [[]], anchors: [] };
  const input = {
    ...seed,
    load,
    canonicalBindings: { owner, edits: new Map() },
  };
  const first = settleEquations(input, false);
  const installed = openLayoutRelation(owner).current;
  expect(installed?.hasLoadIncidences).toBe(true);
  expect(settleEquations(input, false).root.output).toEqual(first.root.output);
  expect(openLayoutRelation(owner).current).toBe(installed);
  settleEquations({ ...input, load: { scopes: [['show']], anchors: [] } }, false);
  expect(openLayoutRelation(owner).current).not.toBe(installed);
  expect(openLayoutRelation(owner).current?.index.defaults.has('/value')).toBe(false);
});

it('withdraws a deleted reader from the shared load index', () => {
  const { root, equations } = settleEquations(
    makeSolveInput({
      type: 'object',
      properties: {
        keep: { type: 'number', controls: { derived: '1' } },
        drop: { type: 'number', controls: { derived: '2' } },
      },
    }, {}),
    false,
  );
  const load: LoadProtection = { scopes: [[]], anchors: [] };
  const previous: LayoutRelation = {
    ...patchLayoutRelation(undefined, equations, root, [], load),
    hasGates: true,
    hasLoadIncidences: true,
    loadScope: readLoadProtectionToken(load),
    equations,
    occurrences: new EquationTable(equations),
    trimmed: [],
    componentEntries: [0, 1],
    isReverseIndependent: false,
    components: [[0], [1]],
    reverseComponents: [[1], [0]],
  };
  expect(previous.index.defaults.has('/drop')).toBe(true);
  const next = patchLayoutRelation(previous, equations.slice(0, 1), root, [], load);
  expect(next.index).toBe(previous.index);
  expect(next.index.defaults.has('/keep')).toBe(true);
  expect(next.index.defaults.has('/drop')).toBe(false);
});
