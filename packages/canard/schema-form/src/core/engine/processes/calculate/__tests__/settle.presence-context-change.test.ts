import { describe, expect, it } from 'vitest';

import type { BlueprintSchema } from '../../../structures/blueprint';
import { dispatchContextChange } from '../../dispatch';
import { mountPresenceTree } from './helpers/mountPresenceTree';
import { observePresenceTree } from './helpers/observePresenceTree';

/** Forms whose presence depends on the context through relocated and watched paths. */
const scenes: { label: string; schema: BlueprintSchema; value: unknown }[] = [
  {
    label: 'M10 new occurrence after a false location query',
    schema: {
      type: 'object',
      properties: {
        q: { type: 'string', controls: { active: '../other === 1' } },
        other: { type: 'number' },
        side: {
          type: 'object',
          properties: {
            x: { type: 'string', controls: { active: '(@).on === true' } },
          },
        },
        p: {
          type: 'object',
          properties: {
            n: {
              type: 'object',
              controls: { active: '(@).on === true' },
              properties: {
                z: {
                  type: 'string',
                  controls: { active: "../../../side/x === 'v'" },
                },
              },
            },
          },
        },
      },
    },
    value: { q: 'Q', other: 1, side: { x: 'v' }, p: { n: { z: 'Z' } } },
  },
  {
    label: 'M11 strict prefix of a relocated watched path',
    schema: {
      type: 'object',
      properties: {
        q: { type: 'string', controls: { active: '../other === 1' } },
        other: { type: 'number' },
        a: {
          type: 'object',
          properties: {
            y: { type: 'string', controls: { active: '(@).on === true' } },
          },
        },
        g: {
          type: 'object',
          properties: {
            side: {
              type: 'object',
              controls: { active: '(@).on === true' },
              properties: {
                x: { type: 'string' },
              },
            },
          },
        },
        h: {
          type: 'object',
          properties: {
            r: {
              type: 'string',
              controls: { active: "../../g/side/x === 'v'" },
            },
          },
        },
      },
    },
    value: {
      q: 'Q',
      other: 1,
      a: { y: 'Y' },
      g: { side: { x: 'v' } },
      h: { r: 'R' },
    },
  },
];

describe('a context change settles presence as a fresh mount does', () => {
  for (const scene of scenes)
    for (const start of [false, true])
      it(`${scene.label}, start=${start}`, () => {
        const root = mountPresenceTree(scene.schema, scene.value, {
          on: start,
        });
        for (const on of [!start, start]) {
          dispatchContextChange(root, { on });
          expect(observePresenceTree(root)).toEqual(
            observePresenceTree(
              mountPresenceTree(scene.schema, scene.value, { on }),
            ),
          );
        }
      });
});
