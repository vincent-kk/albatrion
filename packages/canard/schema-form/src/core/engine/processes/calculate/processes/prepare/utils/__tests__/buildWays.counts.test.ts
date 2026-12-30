import { expect, it, vi } from 'vitest';

import type { AuthoredSchema } from '@/schema-form/core/engine/foundations/types/jsonSchema';
import { blueprint } from '@/schema-form/core/engine/processes/compile';

import type { EdgeInput } from '../../../../structures/contract/types/graphInput';
import { buildGraphInput } from '../buildGraphInput';

const bound = vi.hoisted(() => ({ hosts: 0 }));
vi.mock('../buildGraphInput/readHost', async (load) => {
  const { readHost } = await load<typeof import('../buildGraphInput/readHost')>();
  return {
    readHost: (...given: Parameters<typeof readHost>) => {
      bound.hosts++;
      return readHost(...given);
    },
  };
});

/** Bind objects inside each other, each with a condition, and count the conditions their declarations have and those bound. */
function countConditions(levels: number): { readonly declared: number; readonly bound: number } {
  const nest = (left: number): object => ({
    type: 'object',
    properties: { v: { type: 'number' }, ...(left > 0 && { next: nest(left - 1) }) },
    controls: { active: '/on === 1' },
  });
  const schema = { type: 'object', properties: { on: { type: 'number' }, p: nest(levels) } } as AuthoredSchema;
  bound.hosts = 0;
  let declared = 0;
  const visit = (edge: EdgeInput): void => {
    for (const { gates, ways } of edge.contributions) {
      declared += gates.length;
      if (ways.length === 1) expect(ways[0].gates).toBe(gates);
    }
    edge.layout().properties.forEach(visit);
  };
  visit(buildGraphInput(blueprint(schema)).root);
  return { declared, bound: bound.hosts };
}

it('binds the conditions of a declaration once for itself and for the only way that brings it', () => {
  for (const levels of [4, 8, 16]) {
    const { declared, bound: hosts } = countConditions(levels);
    expect(declared).toBeGreaterThan(levels);
    expect(hosts).toBe(declared);
  }
});
