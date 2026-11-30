import { afterEach, describe, expect, it, vi } from 'vitest';

import { createTestValidator } from '@/schema-form/core/__tests__/fixtures/createTestValidator';
import type { TestGuardMode } from '@/schema-form/core/__tests__/fixtures/createTestValidator';

import { createDispatchTree } from '../../__tests__/fixtures/createDispatchTree';
import { default as headFixture } from '../../__tests__/fixtures/ownedInlineHead.json';
import { ajvConditionProvider } from '../../__tests__/step-reference/ajvConditionProvider';
import type { BlueprintSchema } from '../../blueprint';
import { find } from '../../navigation';
import { WriteOption } from '../../types/value';
import {
  dispatchMount,
  dispatchSetValue,
  subscribeFieldNode,
} from '../../write';
import { followStepReference } from './fixtures/followStepReference';
import { pinPresentReadings } from './fixtures/pinPresentReadings';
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
  it('writes {}, null and undefined over every owned inline head form as the reference does, and rejects the invalid ones', () => {
    expect(headFixture.cases).toHaveLength(59);
    const outside: string[] = [];
    const rejected: unknown[] = [];
    const failures: unknown[] = [];
    for (const sample of headFixture.cases) {
      const schema: BlueprintSchema = sample.schema;
      let tree: ReturnType<typeof createDispatchTree>;
      try {
        tree = createDispatchTree(schema, undefined, createTestValidator());
      } catch (error) {
        rejected.push([sample.label, Reflect.get(Object(error), 'code')]);
        continue;
      }
      const follower = followStepReference(schema, undefined, {
        conditionProvider: ajvConditionProvider(),
      });
      try {
        const { root } = tree;
        dispatchMount(root, undefined);
        for (const value of [{}, null, undefined])
          dispatchSetValue(root, value);
        follower.check();
        if (follower.outside !== undefined)
          outside.push(`${sample.label}: ${follower.outside}`);
      } catch (error) {
        failures.push([sample.label, String(error).split('\n')[0]]);
      } finally {
        follower.restore();
      }
    }
    pinPresentReadings({ outside, rejected });
    expect(failures).toEqual([]);
  });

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
        root.runtime.nodeFactory = (entry, parent, runtime) => {
          const node = factory(entry, parent, runtime);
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

  it.each([false, true])(
    'settles if-then branches under an escaped key with automatic writes disabled=%s',
    (disabled) => {
      for (const guardMode of [
        undefined,
        'normal',
        'throw',
        'promise',
      ] satisfies (TestGuardMode | undefined)[]) {
        for (const nested of [false, true]) {
          const host = {
            type: 'object',
            properties: { kind: { type: 'string' } },
            if: { properties: { kind: { const: 'on' } }, required: ['kind'] },
            then: {
              properties: { detail: { type: 'string', default: 'shown' } },
            },
            else: { properties: { fallback: { type: 'number', default: 7 } } },
          };
          const schema: BlueprintSchema = nested
            ? { type: 'object', properties: { 'a/b~c': host } }
            : host;
          const history = () => {
            const { root } = createDispatchTree(
              schema,
              undefined,
              guardMode
                ? createTestValidator(guardMode)
                : createTestValidator(),
              { hasConsumer: () => true, report: () => undefined },
            );
            root.runtime.disableAutomaticWrites = disabled;
            const outputs: unknown[] = [];
            const run = (write: () => void) => {
              try {
                write();
              } catch (error) {
                outputs.push(String(error));
              }
              outputs.push(structuredClone(root.__outputValue__));
            };
            run(() =>
              dispatchMount(
                root,
                nested ? { 'a/b~c': { kind: 'off' } } : { kind: 'off' },
              ),
            );
            for (const kind of ['on', 'off', 'on'])
              run(() =>
                dispatchSetValue(
                  find(root, nested ? '/a~1b~0c/kind' : '/kind')!,
                  kind,
                  WriteOption.Overwrite,
                ),
              );
            return outputs;
          };
          if (guardMode === 'throw' || guardMode === 'promise')
            pinPresentReadings({ guardMode, nested, outputs: history() });
          else
            runOnStepReference(schema, history, {
              switches: { conditionProvider: ajvConditionProvider() },
            });
        }
      }
    },
  );
});
