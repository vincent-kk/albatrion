import { beforeEach, expect, it, vi } from 'vitest';

import {
  type FieldNode,
  buildFieldNodeTree,
  mountFieldNode,
} from '@/schema-form/core/surface';

import type { State } from '../../../../structures/state/types/state';

const asked = vi.hoisted(() => [] as string[]);

/** A rule that is asked compares what it reads before it runs, so its calls do not tell whether it was asked. */
vi.mock('../../utils/queue/enqueue', async (importOriginal) => {
  const { enqueue } =
    await importOriginal<typeof import('../../utils/queue/enqueue')>();
  return {
    enqueue: (state: State, id: number): void => {
      asked.push(state.template[id]!.pointer[state.local[id]!]!);
      enqueue(state, id);
    },
  };
});

beforeEach(() => {
  asked.length = 0;
});

it('asks the rules that read an address only when it shows another value', () => {
  const number = { type: 'number' } as const;
  const root = buildFieldNodeTree({
    jsonSchema: {
      type: 'object',
      properties: {
        x: number,
        formula: { ...number, controls: { derived: '../x + 1' } },
        condition: { ...number, controls: { active: '../x === 1' } },
        flag: { ...number, controls: { visible: '../x === 1' } },
      },
    },
    defaultValue: { x: 1 },
  }) as FieldNode;
  mountFieldNode(root);
  asked.length = 0;
  const x = root.find('/x')!;
  // The field keeps another source and reads the same number from it.
  x.setValue('1');
  expect(x.source).toBe('1');
  expect(asked).toEqual([]);
  x.setValue(2);
  expect(new Set(asked).size).toBe(3);
});
