import { expect, it } from 'vitest';

import { histories } from '../../../__tests__/step-reference/fixtures/storedHostHistories';
import type { FieldSource } from '../../types/sourceState';
import { settleEquations } from '../utils/graph/settleEquations';
import { seedChangedReaders } from '../utils/graph/settleLayout/registers/seedChangedReaders';
import { openLayoutRelation } from '../utils/graph/settleLayout/relations/openLayoutRelation';
import { makeSolveInput } from './makeSolveInput';

it("seeds /p's stored reader for a source edit at /p/a", () => {
  const owner = {};
  const input = {
    ...makeSolveInput(histories.existingLeaf[0].schema, { p: { a: 'held' } }),
    canonicalBindings: { owner, edits: new Map() },
    predicate: () => true,
  };
  const { root } = settleEquations(input, false);
  const graph = openLayoutRelation(owner).current;
  if (!graph) throw new Error('Expected installed reader registers');
  const leaf = root.children[0].children.find(
    ({ pointer }) => pointer === '/p/a',
  )?.source;
  if (!leaf) throw new Error('Expected installed leaf at /p/a');
  const edit: FieldSource = {
    ...leaf,
    storage: 'whole',
    rawContainer: undefined,
    array: undefined,
    object: undefined,
    value: 'changed',
  };
  const readers = [...(graph.index.subtreeRaw.get('/p') ?? [])];
  expect(readers).toHaveLength(1);
  expect(
    seedChangedReaders(
      {
        ...input,
        canonicalBindings: {
          owner,
          previous: { fields: new Map(), context: {}, output: root.output },
          edits: new Map([[edit.slot, edit]]),
        },
      },
      graph,
    ),
  ).toEqual(new Set(readers));
});

it("adds a child replacement predecessor to /p's stored reader", () => {
  const input = makeSolveInput(histories.replacement[0].schema, {
    p: { c: 'held' },
    sw: false,
  });
  const { equations, edges } = settleEquations(
    { ...input, predicate: () => true },
    false,
  );
  const host = equations.findIndex(
    (equation) =>
      equation.kind === 'gate' &&
      equation.rule.readsStoredHost &&
      equation.rule.host === '/p',
  );
  expect(host).toBeGreaterThanOrEqual(0);
  const replacements = equations.flatMap((equation, index) =>
    equation.kind === 'gate' && equation.typeTargets.has('/p/c') ? [index] : [],
  );
  expect(replacements.length).toBeGreaterThan(0);
  expect(edges[host]).toEqual(expect.arrayContaining(replacements));
});
