import { expect, it, vi } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';
import type { AuthoredSchema } from '@/schema-form/core/engine/foundations/types/jsonSchema';

const walked = vi.hoisted(() => ({ addresses: 0 }));
vi.mock('../../../../structures/state/utils/selections/walkSlot', async (load) => {
  const { walkSlot } = await load<typeof import('../../../../structures/state/utils/selections/walkSlot')>();
  return {
    walkSlot: (...given: Parameters<typeof walkSlot>) => {
      walked.addresses++;
      return walkSlot(...given);
    },
  };
});

const number = { type: 'number' };
const D = { $ref: '#/$defs/D' };

/** Open a list of rows whose field two ways bring, one of them under a condition, with a piece between them. */
const open = (rows: number, definition: object) =>
  nodeFromJSONSchema({
    jsonSchema: {
      type: 'object',
      properties: {
        on: number,
        list: {
          type: 'array',
          items: {
            type: 'object',
            properties: { v: { allOf: [D, { title: 'M' }, { ...D, controls: { active: '/on === 1' } }] } },
          },
        },
      },
      $defs: { D: definition },
    } as unknown as AuthoredSchema,
    defaultValue: { on: 0, list: Array.from({ length: rows }, (_, v) => ({ v })) } as never,
  });

/** Read the title that the first row shows. */
const readTitle = (root: ReturnType<typeof open>) =>
  (root.find('/list/0/v')!.jsonSchema as { title: string }).title;

it('walks the ways of a field once for all rows and for the next one when a condition turns', () => {
  for (const rows of [4, 16, 64]) {
    const root = open(rows, { ...number, title: 'D' });
    walked.addresses = 0;
    root.find('/on')!.setValue(1 as never);
    expect(readTitle(root)).toBe('D');
    expect(walked.addresses).toBe(1);
  }
});

it('shows a row that is there and the next one by the ways that are open now', () => {
  const root = open(1, { ...number, title: 'D' });
  const readTitles = () => {
    const { items } = root.find('/list')!.jsonSchema as { items: { properties: { v: { title: string } } } };
    return [readTitle(root), items.properties.v.title];
  };
  expect(readTitles()).toEqual(['M', 'M']);
  root.find('/on')!.setValue(1 as never);
  expect(readTitles()).toEqual(['D', 'D']);
  root.find('/on')!.setValue(0 as never);
  expect(readTitles()).toEqual(['M', 'M']);
});
