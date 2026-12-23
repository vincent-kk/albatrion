import { expect, it } from 'vitest';

import type { Graph } from '../../../../../structures/graph/types/graph';
import type { SelectionPlan } from '../../../../../structures/graph/types/selection';
import {
  compileForm,
  createEngineState,
} from './fixtures/createEngineState';
import { operate } from '../operate';
import { beginOperation } from '../writes/beginOperation';
import { rollback } from '../../../utils/journal/rollback';
import { switchRegion } from '../../../utils/instances/expandPropertyRegion/switchRegion';

/** Every column a shell takes from the region it expands into. */
const REGION_COLUMNS = [
  'template',
  'local',
  'instanceMap',
  'rank',
  'selectionAt',
  'placeChild',
  'readView',
  'installValue',
  'readAccepted',
  'acceptAt',
  'formulaAt',
] as const;

it('gives a shell its own coordinate back when the operation that expanded it is undone', () => {
  const engineState = createEngineState(
    compileForm({
      type: 'object',
      properties: {
        value: { type: 'object', properties: { inner: { type: 'number' } } },
      },
    }),
  );
  operate(
    engineState,
    { context: {}, initialData: undefined },
    { kind: 'load', scope: 'mount', value: undefined },
  );
  const state = engineState.state!;
  const id = 1;
  const before = REGION_COLUMNS.map((name) => state[name][id]);
  // A region whose every entry differs from the shell's, which no single authored reference has.
  const region = {
    ...state.graph,
    rank: [99],
    accept: [-1],
    formula: [() => 0],
    selections: new Map([[0, {} as SelectionPlan]]),
    placeChild: [() => 0],
    readView: [() => 0],
    installValue: [() => {}],
    readAccepted: [() => 0],
  } as unknown as Graph;
  beginOperation(state);
  switchRegion(state, id, region, [id]);
  for (const [index, name] of REGION_COLUMNS.entries())
    expect(state[name][id], name).not.toBe(before[index]);
  rollback(state, state.kind.length);
  for (const [index, name] of REGION_COLUMNS.entries())
    expect(state[name][id], name).toBe(before[index]);
});
