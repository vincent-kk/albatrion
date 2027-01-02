import { afterEach, describe, expect, it, vi } from 'vitest';

import { createDispatchTree } from '../../../__tests__/fixtures/createDispatchTree';
import type { BlueprintSchema } from '../../../structures/blueprint';
import { find } from '../../../structures/record/navigation';
import { WriteOption } from '../../../foundations/types/value';
import {
  dispatchMount,
  dispatchSetValue,
  subscribeFieldNode,
} from '../../dispatch';
import { runOnStepReference } from './fixtures/runOnStepReference';

afterEach(() => vi.restoreAllMocks());

/**
 * Build an object whose `oneOf` branches are selected by `/kind`, each with three defaulted payload fields.
 * @param count - Number of branches; 40 branches have 122 fields
 * @returns The authored schema
 */
const createFixedBranchSchema = (count: number): BlueprintSchema => ({
  type: 'object',
  properties: {
    common: { type: 'string', default: 'shared' },
    kind: { type: 'string', default: 'kind_0' },
  },
  oneOf: Array.from({ length: count }, (_, index) => ({
    controls: { active: `./kind === 'kind_${index}'` },
    properties: {
      [`payload_${index}_a`]: { type: 'string', default: `a_${index}` },
      [`payload_${index}_b`]: { type: 'number', default: index },
      [`payload_${index}_c`]: { type: 'boolean', default: index % 2 === 0 },
    },
  })),
});

describe('child selection through public writes', () => {

  it.each([5, 10, 20, 40])(
    'switches among %i oneOf branches with every node listened to',
    (count) => {
      const schema = createFixedBranchSchema(count);
      runOnStepReference(schema, () => {
        const { root } = createDispatchTree(schema);
        const delivered: unknown[] = [];
        const listen = (node: typeof root) =>
          subscribeFieldNode(node, (event) =>
            delivered.push([node.path, event]),
          );
        listen(root);
        const factory = root.runtime.nodeFactory;
        root.runtime.nodeFactory = (entry, parent, runtime, ...rest) => {
          const node = factory(entry, parent, runtime, ...rest);
          listen(node);
          return node;
        };
        dispatchMount(root, { kind: 'kind_0' });
        for (const kind of ['kind_4', 'kind_0', 'kind_4', 'kind_0'])
          dispatchSetValue(find(root, '/kind')!, kind, WriteOption.Overwrite);
        expect(Object(root.__outputValue__).kind).toBe('kind_0');
      });
    },
  );
});
