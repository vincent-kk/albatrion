import { expect, it, vi } from 'vitest';

import type { AuthoredSchema } from '@/schema-form/core/engine/foundations/types/jsonSchema';
import { blueprint } from '@/schema-form/core/engine/processes/compile';

import { buildGraphInput } from '../buildGraphInput';
import { compileGraph } from '../compileGraph';

const walked = vi.hoisted(() => ({ addresses: 0 }));
vi.mock('../../../../structures/state/utils/selections/walkSlot', async (load) => {
  const actual = await load<typeof import('../../../../structures/state/utils/selections/walkSlot')>();
  return {
    ...actual,
    walkSlot: (...given: Parameters<typeof actual.walkSlot>) => {
      walked.addresses++;
      return actual.walkSlot(...given);
    },
  };
});

/** Count the walks over an address while a form with this many fields is compiled. */
function countWalks(fields: number, field: object): number {
  walked.addresses = 0;
  const schema = {
    type: 'object',
    properties: { on: { type: 'number' }, ...Object.fromEntries(Array.from({ length: fields }, (_, at) => [`f${at}`, field])) },
    $defs: { D: { type: 'number' } },
  } as AuthoredSchema;
  expect(typeof compileGraph(buildGraphInput(blueprint(schema)))).toBe('object');
  return walked.addresses;
}

const D = { $ref: '#/$defs/D' };

it('walks a field that two ways bring once where no condition tells its start from its loading', () => {
  for (const fields of [8, 16, 32]) expect(countWalks(fields, { allOf: [D, D] })).toBe(fields);
});
