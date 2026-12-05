import { expect, it } from 'vitest';

import { SlotBindings } from '../../utils/sources/SlotBindings';
import type { ProjectionParent } from '../types/projectionParent';
import type { ProjectionState } from '../types/projectionState';
import { prepareFieldProjection } from '../utils/projection/prepareFieldProjection';
import { projectField } from '../utils/projection/projectField';
import { makeSolveInput } from './makeSolveInput';

it('uses the alternate store and rebinds a checkpoint source when its selected type changes', () => {
  const input = makeSolveInput(
    { type: 'object', properties: { child: { type: 'number' } } },
    {},
  );
  const root = input.sources.get('root');
  const entry = input.blueprint.root.childEntries[0];
  if (!root || !entry) throw new Error('Expected a container and child route');
  const path = ['child'];
  const slot = input.resolveSourceSlot(path, entry.node.id, root.slot);
  const sources = new Map(input.sources);
  const source = {
    path, slot, parentSlot: root.slot, template: entry.node.id,
    nodeType: 'string', instance: 1, value: 'held',
  } as const;
  sources.set(slot, source);
  const prior = new SlotBindings();
  prior.set(slot, 1, source);
  const state: ProjectionState = {
    input: {
      ...input, sources,
      canonicalBindings: {
        owner: {}, edits: new Map(),
        previous: { fields: new Map(), instancesBySlot: prior, context: {}, output: {} },
      },
    },
    expressions: new Map(),
    decisions: new Map(),
    computed: new Map(),
    tupleEvaluations: new Map(),
    arrayPositions: new Map(),
    recursivePositions: new Map(),
    isCollectingEquations: true,
  };
  const parent: ProjectionParent = {
    source: root, pointer: '', isLive: true, sources,
    ancestors: new Set(), declarations: [], gateFrame: { pointer: '' }, rank: [0],
  };
  const candidate = { ...source, value: 7, nodeType: 'number' } as const;
  const alternate = { ...parent, sources: new Map([[slot, candidate]]) };
  expect(
    prepareFieldProjection(state, entry.node, path, alternate, undefined, entry).bound,
  ).toBe(candidate);

  const replacement = projectField(state, entry.node, path, parent, undefined, entry);
  expect(replacement.transition?.previous).toBe(source);
  expect(replacement.source.instance).toBeUndefined();
  expect(replacement.source.nodeType).toBe('number');
});
