import { expect, it } from 'vitest';

import { admitChargeLayer } from './admitChargeLayer';
import { ORIGIN_VOLUME_BUDGET } from './chargeBudget';
import { compileSchema } from './compileSchema';
import { branchingBudgetForms } from './fixtures/causalBudgetForms';
import { observeCausalBudget } from './fixtures/observeCausalBudget';
import { listFields } from './listFields';
import { step } from './step';

it.each([
  { id: 2, charges: 4070, completedLayers: 9, depth: 12, members: 1024 },
  { id: 3, charges: 8313, completedLayers: 5, depth: 9, members: 1995 },
])(
  'refuses the next discovery layer of tree form $id',
  (expected) => {
    const form = branchingBudgetForms.find(({ name }) =>
      name.startsWith(expected.id + ' '),
    );
    if (!form) throw new Error('Missing recursive tree witness');
    const { result, charges, materializationLayers } =
      observeCausalBudget(form);
    expect(result.error?.kind).toBe('materialize');
    expect(charges).toBe(expected.charges);
    expect(materializationLayers).toBe(expected.completedLayers);
    const members = result.error?.members ?? [];
    expect(members).toHaveLength(expected.members);
    expect(
      Math.max(...members.map(({ path }) => path.split('/').length - 1)),
    ).toBe(expected.depth);
    expect(members.every(({ origin }) => origin !== undefined)).toBe(true);
  },
  20_000,
);

it('refuses a recursive layer shared by both targets of one fields gate', () => {
  const form = branchingBudgetForms.find(({ name }) => name.startsWith('4 '));
  if (!form) throw new Error('Missing shared fields witness');
  const { result, charges, materializationLayers } = observeCausalBudget(form);
  expect(result.error?.kind).toBe('materialize');
  expect(charges).toBe(2024);
  expect(materializationLayers).toBe(8);
  const members = result.error?.members ?? [];
  expect(members).toHaveLength(2046);
  expect(
    new Set(members.map(({ path }) => path.split('/').length - 1)),
  ).toEqual(new Set([10, 11]));
  expect(new Set(members.map(({ schemaPath }) => schemaPath))).toEqual(
    new Set(['#/$defs/node/controls/fields/0/controls/active']),
  );
  expect(new Set(members.map(({ origin }) => origin))).toEqual(
    new Set(['/left', '/left/right', '/right', '/right/left']),
  );
}, 20_000);

it('refuses the whole tenth branching injection layer', () => {
  const form = branchingBudgetForms.find(({ write }) => write);
  if (!form) throw new Error('Missing branching injection witness');
  const forward = observeCausalBudget(form);
  const permuted = observeCausalBudget(form, 17);
  expect(forward.result.error?.kind).toBe('inject');
  expect(forward.layers).toBe(9);
  expect(forward.charges).toBe(511);
  const members = forward.result.error?.members;
  expect(members).toHaveLength(512);
  expect(members?.map(({ path }) => path)).toEqual(
    Array.from({ length: 512 }, (_, index) => '/rows/' + (511 + index)),
  );
  const origin = '/rows/0';
  expect(forward.result.readings.get(origin)?.instance).toBeDefined();
  expect(new Set(members?.map((member) => member.origin))).toEqual(
    new Set([origin]),
  );
  expect(permuted.result.error).toEqual(forward.result.error);
});

it('admits and reports the same shared budget under sibling permutations', () => {
  const schema = { type: 'array', items: { type: 'number' } };
  const value = Array.from({ length: 3 }, (_, index) => index);
  const { state } = step(schema, undefined, { kind: 'load', value });
  const fields = listFields(compileSchema(schema), state.sources);
  const root = fields[0];
  if (!root) throw new Error('Missing caller-supplied root');
  const origin = {
    instance: root.slot.instance,
    path: root.path,
    address: [],
    layer: 0,
  };
  const declaration = root.template.order;
  const requests = fields.slice(1).map((owner) => {
    owner.slot.lineage.set(declaration, 4);
    owner.slot.lineage.origins = new Map([[declaration, origin]]);
    return { owner, declaration };
  });
  const key = 'volume:' + origin.instance + ':' + declaration;
  const initial = new Map([[key, ORIGIN_VOLUME_BUDGET - 2]]);
  const forward = admitChargeLayer(requests, initial);
  const reverse = admitChargeLayer([...requests].reverse(), initial);
  expect(reverse).toEqual(forward);
  expect(forward.members).toEqual(
    requests.map(({ owner }) => ({
      path: owner.path,
      instance: owner.slot.instance,
      declaration,
      origin: origin.path,
    })),
  );
  expect([...initial]).toEqual([[key, ORIGIN_VOLUME_BUDGET - 2]]);
});
