import { expect, it } from 'vitest';

import { admitChargeLayer } from './admitChargeLayer';
import { ORIGIN_VOLUME_BUDGET } from './chargeBudget';
import { compileSchema } from './compileSchema';
import { branchingBudgetForms } from './fixtures/causalBudgetForms';
import { observeCausalBudget } from './fixtures/observeCausalBudget';
import { listFields } from './listFields';
import { step } from './step';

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
