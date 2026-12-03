import { expect, it } from 'vitest';

import { admitChargeLayer } from './admitChargeLayer';
import { CHARGE_BUDGET, ORIGIN_VOLUME_BUDGET } from './chargeBudget';
import { compileSchema } from './compileSchema';
import { createLineage } from './createLineage';
import { listFields } from './listFields';
import { step } from './step';
import type { BudgetLedger } from './types';

const schema = { type: 'array', items: { type: 'number' } };

it('counts one chain step for all places demanded by one owner and declaration', () => {
  const { state } = step(schema, undefined, { kind: 'load', value: [] });
  const [owner] = listFields(compileSchema(schema), state.sources);
  if (!owner) throw new Error('Missing demand owner');
  const declaration = owner.template.order;
  const requests = Array.from({ length: 65 }, (_, index) => ({
    owner,
    declaration,
    materialized: {
      path: '/' + index,
      address: [index],
      schemaPath: '#/items',
    },
  }));
  for (const permutation of [requests, [...requests].reverse()]) {
    const ledger: BudgetLedger = new Map();
    const admitted = admitChargeLayer(permutation, ledger);
    expect(admitted.members).toBeUndefined();
    expect(admitted.accepted?.size).toBe(65);
    expect(
      new Set(
        Array.from(admitted.accepted?.values() ?? [], ({ count }) => count),
      ),
    ).toEqual(new Set([1]));
    expect(
      ledger.get('volume:' + owner.slot.instance + ':' + declaration),
    ).toBe(65);
  }
});

it('records the greatest proposed chain count in either member order', () => {
  const { state } = step(schema, undefined, { kind: 'load', value: [] });
  const [owner] = listFields(compileSchema(schema), state.sources);
  if (!owner) throw new Error('Missing demand owner');
  const declaration = owner.template.order;
  const key = owner.slot.instance + ':' + declaration;
  const requests = [1, 5].map((count) => ({
    owner: {
      ...owner,
      slot: { ...owner.slot, lineage: new Map([[declaration, count]]) },
    },
    declaration,
  }));

  const [forward, reversed] = [requests, [...requests].reverse()].map(
    (permutation) => {
      const ledger: BudgetLedger = new Map();
      const result = admitChargeLayer(permutation, ledger);
      expect(result.members).toBeUndefined();
      expect(result.accepted?.size).toBe(2);
      return {
        counts: [...ledger],
        origins: [...(ledger.origins ?? [])],
        layer: ledger.layer,
      };
    },
  );

  expect(forward).toEqual(reversed);
  expect(forward?.counts).toEqual([
    [key, 6],
    ['volume:' + key, 2],
  ]);
});

it('reports chain and volume offenders in declaration and typed path order', () => {
  const { state } = step(schema, undefined, {
    kind: 'load',
    value: Array.from({ length: 11 }, (_, index) => index),
  });
  const fields = listFields(compileSchema(schema), state.sources);
  const [owner, chain, , volume] = fields;
  const tenth = fields[11];
  if (!owner || !chain || !volume || !tenth)
    throw new Error('Missing layer occurrences');
  const origin = {
    instance: owner.slot.instance,
    path: owner.path,
    address: [],
    layer: 0,
  };
  const chainDeclaration = 20;
  const volumeDeclaration = 10;
  const initial = [
    [chain.slot.instance + ':' + chainDeclaration, CHARGE_BUDGET],
    [
      'volume:' + owner.slot.instance + ':' + volumeDeclaration,
      ORIGIN_VOLUME_BUDGET - 1,
    ],
  ] satisfies [string, number][];
  const first = { owner: chain, declaration: chainDeclaration };
  const requests = [volume, tenth].map((field) => {
    field.slot.lineage = new Map();
    field.slot.lineage.origins = new Map([[volumeDeclaration, origin]]);
    return { owner: field, declaration: volumeDeclaration };
  });
  const canonical = [
    {
      path: '/2',
      instance: volume.slot.instance,
      declaration: volumeDeclaration,
      origin: '',
    },
    {
      path: '/10',
      instance: tenth.slot.instance,
      declaration: volumeDeclaration,
      origin: '',
    },
    {
      path: '/0',
      instance: chain.slot.instance,
      declaration: chainDeclaration,
    },
  ];
  for (const permutation of [
    [first, ...requests],
    [...requests, first],
    [...requests].reverse().concat(first),
  ]) {
    const ledger: BudgetLedger = new Map(initial);
    expect(admitChargeLayer(permutation, ledger).members).toEqual(canonical);
    expect([...ledger]).toEqual(initial);
    expect(ledger.origins).toBeUndefined();
    expect(ledger.layer).toBeUndefined();
  }
});

it('joins the greatest count with the earliest origin by typed path and layer', () => {
  const declaration = 30;
  const late = { instance: 1, path: '/rows/2', address: ['rows', 2], layer: 3 };
  const early = {
    instance: 99,
    path: '/rows/2',
    address: ['rows', 2],
    layer: 1,
  };
  const laterPath = {
    instance: 2,
    path: '/rows/10',
    address: ['rows', 10],
    layer: 0,
  };
  const named = {
    instance: 0,
    path: '/rows/2',
    address: ['rows', '2'],
    layer: 0,
  };
  const causes = [laterPath, late, early, named].map((origin, index) =>
    createLineage([], { declaration, count: index + 1, origin }),
  );
  for (const permutation of [causes, [...causes].reverse()]) {
    const lineage = createLineage(permutation);
    expect(lineage.get(declaration)).toBe(4);
    expect(lineage.origins?.get(declaration)).toBe(early);
  }
});
