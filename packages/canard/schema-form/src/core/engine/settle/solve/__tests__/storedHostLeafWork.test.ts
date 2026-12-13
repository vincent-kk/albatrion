import { writeFileSync } from 'node:fs';
import { expect, it, vi } from 'vitest';

import { blueprint } from '../../../blueprint';
import { WriteOption } from '../../../types/value';
import { createSettlementState, operation } from '../../operation';
import { callerWrite } from '../../utils/writes/callerWrite';

const work = vi.hoisted(() => ({
  assemblies: 0,
  sourceSlots: 0,
  directChildVisits: 0,
  predicates: 0,
}));

vi.mock('../utils/source/readStoredHost', async (load) => {
  const actual = await load<typeof import('../utils/source/readStoredHost')>();
  const readStoredHost: typeof actual.readStoredHost = (input, host) => {
    work.assemblies++;
    const observed = new Proxy(host, {
      get(target, key, receiver) {
        if (key !== 'children' && key !== 'equationChildren')
          return Reflect.get(target, key, receiver);
        const children = target[key];
        work.directChildVisits += children?.length ?? 0;
        return children;
      },
    });
    return actual.readStoredHost(
      {
        ...input,
        resolveSourceSlot(...args) {
          work.sourceSlots++;
          return input.resolveSourceSlot(...args);
        },
      },
      observed,
    );
  };
  return { readStoredHost };
});

it('bounds stored-host read work on one leaf edit at four unrelated form sizes', () => {
  const sizes =
    process.env.SCHEMA_FORM_SCALE_RANGE === 'complete'
      ? [64, 256, 1_024, 4_096]
      : [64, 256, 1_024];
  const counts = sizes.map((size) => {
    const unrelated = Object.fromEntries(
      Array.from({ length: size }, (_, index) => ['v' + index, index]),
    );
    const state = createSettlementState(
      blueprint({
        type: 'object',
        properties: {
          ...Object.fromEntries(
            Object.keys(unrelated).map((key) => [key, { type: 'number' }]),
          ),
          p: {
            type: 'object',
            properties: {
              chosen: { type: 'string' },
              retained: { type: 'string' },
              derived: { type: 'string', controls: { derived: '"d"' } },
            },
            if: { minProperties: 2 },
            then: { type: 'object', title: 'On' },
            else: { type: 'object', title: 'Off' },
          },
        },
      }),
      {
        disableAutomaticWrites: false,
        unsetOnInactive: false,
        predicate(_condition, input) {
          work.predicates++;
          return Object.keys(input ?? {}).length >= 2;
        },
      },
    );
    operation(state, {
      kind: 'load',
      scope: 'mount',
      value: { ...unrelated, p: { retained: 'r' } },
      option: WriteOption.None,
    });
    Object.assign(work, {
      assemblies: 0,
      sourceSlots: 0,
      directChildVisits: 0,
      predicates: 0,
    });
    operation(state, {
      kind: 'write',
      write: callerWrite({ path: ['p', 'chosen'] }, 'k', WriteOption.None),
    });
    expect(state.diagnostic).toBeUndefined();
    const schema = [...state.baseline.fields.values()].find(
      ({ context }) => context.dataPath === '/p',
    )?.context.jsonSchema;
    expect(typeof schema === 'object' && schema.title).toBe('On');
    return { size, ...work };
  });
  const { size: _size, ...first } = counts[0];
  expect(first.assemblies).toBeGreaterThan(0);
  expect(first.predicates).toBeGreaterThan(0);
  expect(first.directChildVisits).toBe(first.assemblies * 3);
  expect(counts).toEqual(sizes.map((size) => ({ size, ...first })));
  const output = process.env.SCHEMA_FORM_STORED_HOST_COUNTS;
  if (output) writeFileSync(output, JSON.stringify(counts));
});
