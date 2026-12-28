import { expect, it, vi } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';

import type * as publishing from '../../../wave/utils/publish/publishOutput';

/** Whether each publication of a container that has left changed its output. */
const left = vi.hoisted(() => [] as boolean[]);
vi.mock('../../../wave/utils/publish/publishOutput', async (load) => {
  const { publishOutput } = await load<typeof publishing>();
  return {
    publishOutput: (...call: Parameters<typeof publishOutput>) => {
      const [state, id] = call;
      const hasChanged = publishOutput(...call);
      if (!state.live[id]) left.push(hasChanged);
      return hasChanged;
    },
  };
});

const NUMBER = { type: 'number' } as const;

it('gives a formula the recursive object it reads on its first reading', () => {
  const next = { $ref: '#/$defs/row' } as const;
  const root = nodeFromJSONSchema({
    jsonSchema: {
      type: 'object',
      properties: {
        top: next,
        seen: { ...NUMBER, controls: { derived: '((/top/next) || {}).x' } },
      },
      $defs: {
        row: { type: ['object', 'null'], properties: { x: NUMBER, next } },
      },
    },
    defaultValue: { top: { next: { x: 2, next: null } } },
  });
  expect(root.find('/seen')?.value).toBe(2);
});

it('publishes it as a change when an object a condition reads leaves', () => {
  const root = nodeFromJSONSchema({
    jsonSchema: {
      type: 'object',
      properties: {
        on: NUMBER,
        box: {
          type: 'object',
          properties: { x: NUMBER },
          controls: { active: '/on === 1' },
        },
        seen: {
          ...NUMBER,
          default: 1,
          controls: { active: '/box !== undefined' },
        },
      },
    },
    defaultValue: { on: 1, box: { x: 2 } },
  });
  left.length = 0;
  root.find('/on')?.setValue(0);
  expect(root.find('/seen')).toBeNull();
  expect(left).toContain(true);
});
