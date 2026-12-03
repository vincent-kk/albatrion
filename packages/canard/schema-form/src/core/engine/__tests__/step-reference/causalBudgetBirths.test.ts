import { expect, it } from 'vitest';

import { admitChargeLayer } from './admitChargeLayer';
import { compileSchema } from './compileSchema';
import { createLineage } from './createLineage';
import { createSlot } from './createSlot';
import { nestedBudgetDemand } from './fixtures/causalBudgetCreators';
import { listFields } from './listFields';
import { bindCandidate } from './settleInput/solveOccurrenceLayout/bindCandidate';
import { step } from './step';
import { writeSource } from './writeSource';

it('refuses both demands when one effective write carries the exhausted count', () => {
  const schema = { type: 'object' };
  const { state } = step(schema, undefined, { kind: 'load', value: {} });
  const [owner] = listFields(compileSchema(schema), state.sources);
  if (!owner) throw new Error('Missing demand owner');
  const declaration = owner.template.order;
  const requests = ['right', 'left'].map((key) => ({
    owner,
    declaration,
    materialized: {
      path: '/' + key,
      address: [key],
      schemaPath: '#/controls/active',
    },
  }));
  const stepLineage = createLineage([new Map([[declaration, 64]]), new Map()]);
  expect(
    admitChargeLayer(requests, new Map(), stepLineage).members?.map(
      ({ path }) => path,
    ),
  ).toEqual(['/left', '/right']);
});

it('gives a child allocated while opening a placeholder the allocating write ancestry', () => {
  const template = compileSchema(nestedBudgetDemand.schema);
  let next = 0;
  const allocate = () => next++;
  const root = createSlot(template, allocate, new Map());
  const repeated = listFields(template, root).find(
    ({ path }) => path === '/inner/next/inner/next',
  );
  if (!repeated) throw new Error('Missing repeated holder');
  expect(repeated.children).toHaveLength(0);
  const declaration = 100;
  repeated.slot.lineage = new Map([[declaration, 64]]);
  writeSource(
    repeated.slot,
    repeated.template,
    { path: '', value: { inner: {} } },
    {
      before: new Map(),
      allocate,
      lineage: new Map([[declaration, 1]]),
    },
  );
  const child = listFields(template, root).find(
    ({ path }) => path === repeated.path + '/inner',
  );
  if (!child) throw new Error('Missing child allocated by the write');
  const request = { owner: child, declaration };
  expect(
    admitChargeLayer([request], new Map()).accepted?.get(request)?.count,
  ).toBe(2);
});

it('gives a fresh selected lifetime the step ancestry', () => {
  const schema = { type: 'number' };
  const template = compileSchema(schema);
  const { state, readings } = step(schema, undefined, {
    kind: 'load',
    value: 1,
  });
  const [field] = listFields(template, state.sources);
  const reading = readings.get('');
  if (!field || !reading) throw new Error('Missing selected reading');
  const declaration = 100;
  field.slot.nodeType = 'string';
  field.slot.lineage = new Map([[declaration, 64]]);
  const former = field.slot.instance;
  expect(
    bindCandidate(
      field,
      reading,
      { original: 'string', anchor: field.slot.id, displaced: new Map() },
      new WeakMap(),
      new WeakMap(),
      () => former + 1,
      new Map([[declaration, 1]]),
    ),
  ).toBe(true);
  expect(field.slot.instance).not.toBe(former);
  const request = { owner: field, declaration };
  expect(
    admitChargeLayer([request], new Map()).accepted?.get(request)?.count,
  ).toBe(2);
});
