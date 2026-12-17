import { describe, expect, it } from 'vitest';

import type { DispatchTestNode } from '../../../__tests__/fixtures/createDispatchTree';
import type { BlueprintSchema } from '../../../structures/blueprint';
import { dispatchSetValue } from '../../dispatch';
import { getDispatchNode } from './fixtures/getDispatchNode';
import { runOnStepReference } from './fixtures/runOnStepReference';
import { mountPresenceTree } from './helpers/mountPresenceTree';
import { observePresenceTree } from './helpers/observePresenceTree';

/**
 * Items whose `name` presence is decided by `expression`.
 * @param expression - Active expression of `name`
 * @param properties - Further item properties
 * @returns The authored schema
 */
const readerSchema = (
  expression: string,
  properties: Record<string, BlueprintSchema> = {},
): BlueprintSchema => ({
  type: 'object',
  properties: {
    items: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          active: { type: 'boolean' },
          name: { type: 'string', controls: { active: expression } },
          ...properties,
        },
      },
    },
  },
});

/**
 * Apply writes to a mounted presence tree while the reference follows them, then require after every write the
 * publication of a fresh mount of the value the write leaves.
 * @param schema - Authored schema
 * @param value - Mounted value
 * @param steps - Writes, each with the value a fresh mount loads to reach the same state
 * @param reference - Whether the form is inside the reference's subset
 */
const writeAgainstFresh = (
  schema: BlueprintSchema,
  value: unknown,
  steps: readonly [write: (root: DispatchTestNode) => void, fresh: unknown][],
  reference = true,
) => {
  const history = () => {
    const root = mountPresenceTree(schema, value);
    return steps.map(([write]) => {
      write(root);
      return observePresenceTree(root);
    });
  };
  const live = reference ? runOnStepReference(schema, history) : history();
  live.forEach((observed, index) =>
    expect(observed).toEqual(
      observePresenceTree(mountPresenceTree(schema, steps[index][1])),
    ),
  );
};

/**
 * Write `active` of the first item.
 * @param active - Written value
 * @returns A step write
 */
const writeFirstActive = (active: boolean) => (root: DispatchTestNode) =>
  dispatchSetValue(getDispatchNode(root, 'items', '0', 'active'), active);

// Item counts of 250 and 1,000 are reduced to 3; the publications do not depend on the count.
describe('presence readers publish what a fresh mount publishes, checked against the reference', () => {
  it('fixed-index and whole-array readers keep their presence after writes', () => {
    for (const whole of [false, true]) {
      const schema = readerSchema(
        whole ? '(../../)?.[0]?.active === true' : '../../0/active === true',
      );
      const items = Array.from({ length: 3 }, () => ({
        active: true,
        name: 'N',
      }));
      writeAgainstFresh(
        schema,
        { items },
        [false, true].map((active) => [
          writeFirstActive(active),
          {
            items: items.map((item, index) =>
              index === 0 ? { ...item, active } : item,
            ),
          },
        ]),
      );
    }
  });

  it('a whole-array state reader below its registering host stays on the exclusion chain', () => {
    const schema = readerSchema('../active === true', {
      state: {
        type: 'string',
        controls: { visible: '(../../)?.[0]?.name !== undefined' },
      },
    });
    const item = { active: true, name: 'N', state: 'S' };
    writeAgainstFresh(
      schema,
      { items: [item] },
      [false, true].map((active) => [
        writeFirstActive(active),
        { items: [{ ...item, active }] },
      ]),
      // `visible` is outside the reference.
      false,
    );
  });

  it(
    'gated, fixed-index and whole-array registration scenes publish as a fresh mount',
    () => {
      for (const kind of ['gated', 'fixed', 'whole'] as const) {
        const items = Array.from({ length: 3 }, (_, index) => ({
          id: `id-${index}`,
          name: `name-${index}`,
          active: index % 2 === 0,
        }));
        const schema: BlueprintSchema = {
          type: 'object',
          properties: {
            items: {
              type: 'array',
              default: items,
              items: {
                type: 'object',
                properties: {
                  id: { type: 'string' },
                  name: {
                    type: 'string',
                    controls: {
                      active:
                        kind === 'gated'
                          ? '../active === true'
                          : kind === 'fixed'
                            ? '../../0/active === true'
                            : '(../../)?.[0]?.active === true',
                    },
                  },
                  active: { type: 'boolean' },
                },
              },
            },
          },
        };
        writeAgainstFresh(schema, undefined, [
          [
            writeFirstActive(false),
            {
              items: items.map((item, index) =>
                index === 0 ? { ...item, active: false } : item,
              ),
            },
          ],
        ]);
      }
    },
  );

  it(
    'presence location lookups follow a root mode switch',
    () => {
      const schema: BlueprintSchema = {
        type: 'object',
        properties: {
          mode: { type: 'string' },
          items: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                active: { type: 'boolean' },
                name: {
                  type: 'string',
                  controls: { active: '../../0/active === true' },
                },
                c: {
                  type: 'string',
                  controls: { active: '../../../mode === "on"' },
                },
              },
            },
          },
        },
      };
      const value = {
        mode: 'on',
        items: Array.from({ length: 3 }, () => ({
          active: true,
          name: 'N',
          c: 'C',
        })),
      };
      writeAgainstFresh(
        schema,
        value,
        ['off', 'on'].map((modeValue) => [
          (root: DispatchTestNode) =>
            dispatchSetValue(getDispatchNode(root, 'mode'), modeValue),
          { ...value, mode: modeValue },
        ]),
      );
    },
  );
});
