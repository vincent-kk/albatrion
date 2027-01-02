import { createEngine } from '../../../../../__tests__/differential-probe/engine/createEngine';
import { runBoundary } from '../../../../../__tests__/differential-probe/engine/runBoundary';
import type { ProbeForm } from '../../../../../__tests__/differential-probe/types';
import { graphObservation } from './generalGraph/graphObservation';

/** Recursive and array holders bind the same authored formula at different positions. */
export const repeatedHolders: ProbeForm = {
  name: 'recursive holders with tied declaration ranks',
  schema: {
    type: 'object',
    properties: {
      tree: { $ref: '#/$defs/branch' },
      rows: {
        type: 'array',
        options: { omitTrailingEmpty: true },
        prefixItems: [{ type: 'number', controls: { derived: '../2 ?? 0' } }],
        items: { type: 'number', controls: { derived: '../0 ?? 0' } },
      },
    },
    $defs: {
      branch: {
        type: 'object',
        properties: {
          seed: { type: 'number' },
          own: { type: 'number', controls: { derived: './ ?? ../seed' } },
          next: { $ref: '#/$defs/branch' },
        },
      },
    },
  },
  data: { tree: { seed: 1, next: { seed: 2 } }, rows: [0, 1, 2] },
  operations: [
    { kind: 'insert', path: '/rows', index: 1, value: 3 },
    { kind: 'remove', path: '/rows', index: 2 },
    { path: '/tree/next/seed', value: 5 },
    { path: '/tree', value: { seed: 8 } },
    { path: '/tree', value: { seed: 3, next: { seed: 4 } } },
  ],
};

/**
 * Exercise every member of a public operation history.
 * @param form - Authored input and ordered operations for a fresh root
 */
export function replay(form: ProbeForm): void {
  const engine = createEngine(form);
  runBoundary(engine, { kind: 'load', value: form.data }, true, undefined);
  for (const operation of form.operations ?? [])
    runBoundary(engine, operation, false, engine.root.outputValue);
  if (graphObservation.failure) throw graphObservation.failure;
}
