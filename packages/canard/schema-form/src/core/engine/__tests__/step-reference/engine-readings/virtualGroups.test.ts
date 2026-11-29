import { expect, it, vi } from 'vitest';

import { makeFieldNodeTree } from '@/schema-form/core/__tests__/makeFieldNodeTree';

import * as settlement from '../../../settle/utils/settlement/createSettlementContext';

it.each([
  { target: '/pair', value: ['left', 'right'], rounds: 1 },
  { target: '/left', value: 'left', rounds: undefined },
])(
  'counts an equal automatic write to $target as the observed number of rounds',
  ({ target, value, rounds }) => {
    const { root } = makeFieldNodeTree({
      type: 'object',
      properties: {
        left: { type: 'string' },
        right: { type: 'string' },
        trigger: {
          type: 'boolean',
          controls: {
            injectTo: (active: unknown) =>
              active ? { [target]: value } : undefined,
          },
        },
      },
      options: { virtual: { pair: { fields: ['left', 'right'] } } },
    });
    root.setValue({ trigger: false, left: 'left', right: 'right' });
    const contexts = vi.spyOn(settlement, 'createSettlementContext');
    try {
      root.find('/trigger')?.setValue(true);
      expect(root.find('/pair')?.value).toEqual(['left', 'right']);
      expect(root.outputValue).toEqual({
        trigger: true,
        left: 'left',
        right: 'right',
      });
      expect(contexts).toHaveBeenCalledOnce();
      expect(contexts.mock.results[0]?.value?.deriveRounds).toBe(rounds);
    } finally {
      contexts.mockRestore();
    }
  },
);
