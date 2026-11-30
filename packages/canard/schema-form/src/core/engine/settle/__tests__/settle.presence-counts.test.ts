import { afterEach, expect, it, vi } from 'vitest';

import type { BlueprintSchema } from '../../blueprint';
import { engineModes } from '../../__tests__/fixtures/engineModes';
import { dispatchSetValue } from '../../write';
import { getDispatchNode } from './fixtures/getDispatchNode';
import { mountPresenceTree } from './helpers/mountPresenceTree';
import { observePresenceTree } from './helpers/observePresenceTree';

/** Count contracts deliberately use record mode; shipping skip mode allocates no counters. */
const previousMode = engineModes.gateWheel;
afterEach(() => {
  vi.restoreAllMocks();
  engineModes.setMode('gateWheel', previousMode);
});

/** Array readers share one authored template while keeping caller values independent. */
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

it.each(['record', 'skip', 'shadow'] as const)(
  '%s: folded watch unions preserve mixed, multiple-index and presence reads',
  (mode) => {
    engineModes.setMode('gateWheel', mode);
    for (const expression of [
      '../../0/active === true && (../../)?.length > 0',
      '../../0/active === true && ../../1/active === true',
      '../../0/active === true',
    ]) {
      const schema = readerSchema(expression, {
        enabled: { type: 'boolean' },
        active: {
          type: 'boolean',
          controls: { active: '../enabled === true' },
        },
      });
      const value = {
        items: [
          { enabled: true, active: true, name: 'A' },
          { enabled: true, active: true, name: 'B' },
        ],
      };
      const root = mountPresenceTree(schema, value);
      for (const index of [0, 1])
        for (const enabled of [false, true]) {
          dispatchSetValue(
            getDispatchNode(root, 'items', '' + index, 'enabled'),
            enabled,
          );
          const expected = mountPresenceTree(schema, {
            items: value.items.map((entry, position) =>
              position === index ? { ...entry, enabled } : entry,
            ),
          });
          expect(observePresenceTree(root)).toEqual(
            observePresenceTree(expected),
          );
        }
    }
  },
);
