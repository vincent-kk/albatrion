import { expect, it } from 'vitest';

import type {
  CausalOrigin,
  ChargeLedger,
  ChargeRequest,
} from '../../types/budget';
import { chargeLineageLayer } from '../../utils/budget/chargeLineageLayer';
import { createLineage } from '../../utils/budget/createLineage';
import { ORIGIN_VOLUME_BUDGET } from '../../utils/budget/originVolumeBudget';
import { SETTLEMENT_BUDGET } from '../../utils/budget/settlementBudget';

it('spends one chain step for all places demanded by one owner and declaration', () => {
  const requests = Array.from(
    { length: 65 },
    (_, index): ChargeRequest<number> => ({
      instance: 0,
      path: [],
      declaration: '#/items',
      schemaPath: '#/items',
      order: [0],
      materializedPath: [index],
    }),
  );
  for (const permutation of [requests, [...requests].reverse()]) {
    const ledger: ChargeLedger<number> = {
      lineage: new Map(),
      volumes: new Map(),
      layer: 0,
    };
    const result = chargeLineageLayer(ledger, permutation);
    if (result.kind !== 'admitted')
      throw new Error('The shared-owner layer must be admitted');
    expect(result.charges.size).toBe(65);
    expect(
      new Set(
        Array.from(result.charges.values(), ({ count, volume }) =>
          JSON.stringify([count, volume]),
        ),
      ),
    ).toEqual(new Set(['[1,65]']));
    expect(ledger.lineage.get(0)?.get('#/items')).toBe(1);
    expect(
      Array.from(ledger.volumes.values(), (volume) => volume.get('#/items')),
    ).toEqual([65]);
  }
});

it('reports the union of chain and volume offenders in canonical order', () => {
  const origin: CausalOrigin = { path: [], layer: 0 };
  const volume = '#/laterName';
  const chain = '#/earlierName';
  const owner = {
    instance: 1,
    declaration: chain,
    schemaPath: chain,
    order: [1],
    path: [0],
  };
  const siblings = [10, 2].map(
    (index): ChargeRequest<number> => ({
      instance: index,
      declaration: volume,
      schemaPath: volume,
      path: [index],
      order: [0],
      inherited: createLineage([], { declaration: volume, count: 1, origin }),
    }),
  );
  for (const permutation of [
    [owner, ...siblings],
    [...siblings, owner],
    [...siblings].reverse().concat(owner),
  ]) {
    const spent = new Map([[chain, SETTLEMENT_BUDGET]]);
    const total = new Map([[volume, ORIGIN_VOLUME_BUDGET - 1]]);
    const ledger: ChargeLedger<number> = {
      lineage: new Map([[1, spent]]),
      volumes: new Map([[origin, total]]),
      layer: 1,
    };
    const result = chargeLineageLayer(ledger, permutation);
    if (result.kind !== 'exhausted')
      throw new Error('The mixed layer must be refused');
    expect(
      result.members.map(({ request, origin }) => [request.path, origin?.path]),
    ).toEqual([
      [[2], []],
      [[10], []],
      [[0], undefined],
    ]);
    expect([...ledger.lineage]).toEqual([[1, spent]]);
    expect([...ledger.volumes]).toEqual([[origin, total]]);
    expect(ledger.layer).toBe(1);
  }
});

it('orders inherited origins by frozen typed path before the first-charge layer', () => {
  const declaration = '#/items';
  const late = { path: ['rows', 2], layer: 3 };
  const early = { path: ['rows', 2], layer: 1 };
  const laterPath = { path: ['rows', 10], layer: 0 };
  const named = { path: ['rows', '2'], layer: 0 };
  const causes = [laterPath, late, early, named].map((origin, index) =>
    createLineage([], { declaration, origin, count: index + 1 }),
  );
  for (const permutation of [causes, [...causes].reverse()]) {
    const joined = createLineage(permutation);
    expect(joined.get(declaration)).toBe(4);
    expect(joined.origins?.get(declaration)).toBe(early);
  }
});
