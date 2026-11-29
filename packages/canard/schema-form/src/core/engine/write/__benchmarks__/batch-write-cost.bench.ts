import { bench, describe } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';
import type { FieldNode } from '@/schema-form/core/surface';
import type { JSONSchema } from '@/schema-form/types';

/** Two independent forms receive the same alternating writes, with no listeners. */
const workloads = [
  { name: '10 independent fields', count: 10 },
  { name: '100 independent fields', count: 100 },
  {
    name: '10 fields with one derived and one injectTo each',
    count: 10,
    ownRules: true,
  },
  { name: '10 fields read by one derived', count: 10, sharedRule: true },
  { name: '10 array items', count: 10, array: true },
];

for (const { name, count, ownRules, sharedRule, array } of workloads) {
  const keys = Array.from({ length: count }, (_, index) =>
    array ? String(index) : `f${index}`,
  );
  const properties: Record<string, JSONSchema> = {};
  for (const key of keys) {
    properties[key] = {
      type: 'number',
      default: 0,
      ...(ownRules && {
        controls: {
          injectTo: (value: unknown) => ({ [`../${key}Injected`]: value }),
        },
      }),
    };
    if (ownRules) {
      properties[`${key}Computed`] = {
        type: 'number',
        controls: { derived: `../${key} * 2` },
      };
      properties[`${key}Injected`] = { type: 'number' };
    }
  }
  if (sharedRule)
    properties.sum = {
      type: 'number',
      controls: { derived: keys.map((key) => `../${key}`).join(' + ') },
    };

  const schema: JSONSchema = array
    ? { type: 'array', items: { type: 'number' } }
    : { type: 'object', properties };
  describe(name, () => {
    for (const batched of [true, false]) {
      const root: FieldNode = nodeFromJSONSchema({
        jsonSchema: schema,
        ...(array && { defaultValue: keys.map(() => 0) }),
      });
      const nodes = keys.map((key) => {
        const node = root.find('/' + key);
        if (!node) throw new Error(`Missing benchmark field: ${key}`);
        return node;
      });
      let value = 0;
      const write = () => {
        for (const node of nodes) node.setValue(value);
      };
      bench(
        batched ? 'batch' : 'one by one',
        () => {
          value = value === 1 ? 2 : 1;
          if (batched) root.batch(write);
          else write();
        },
        { time: 1000 },
      );
    }
  });
}
