import { createRef } from 'react';

import { act, cleanup, render } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';

import { Form } from '@/schema-form/components/Form';
import type { FormHandle } from '@/schema-form/components/Form';
import { isArrayNode } from '@/schema-form/core/surface';
import type { JSONSchema } from '@/schema-form/types';

import { ValidationMode } from '../../../foundations/types/state';

afterEach(cleanup);

/**
 * Mount a list whose second declaration selects the numeric item fold.
 * @param keyword - Selects a repeated item or a fixed tuple position.
 * @param list - Initial values for the selected numeric fold.
 * @returns The mounted public array node.
 */
function mountNumericFold(keyword: 'items' | 'prefixItems', list: number[]) {
  const schema: JSONSchema = {
    type: 'object',
    properties: {
      a: { type: 'boolean' },
      b: { type: 'boolean' },
      list: {
        type: 'array',
        allOf:
          keyword === 'items'
            ? [
                { controls: { active: '../a' }, items: { type: 'string' } },
                { controls: { active: '../b' }, items: { type: 'number' } },
              ]
            : [
                {
                  controls: { active: '../a' },
                  prefixItems: [{ type: 'string' }],
                },
                {
                  controls: { active: '../b' },
                  prefixItems: [{ type: 'number' }],
                },
              ],
      },
    },
  };
  const handle = createRef<FormHandle>();
  render(
    <Form
      ref={handle}
      jsonSchema={schema}
      defaultValue={{ a: false, b: true, list }}
      validationMode={ValidationMode.None}
    >
      {() => null}
    </Form>,
  );
  const node = handle.current?.findNode('/list');
  if (!isArrayNode(node)) throw new Error('Expected the numeric-fold list');
  return node;
}

it.each(['loaded', 'pushed'] as const)(
  'returns the updated numeric value when removing a %s item inside a batch',
  (origin) => {
    const list = mountNumericFold('items', origin === 'loaded' ? [7] : []);
    act(() => {
      list.batch(() => {
        if (origin === 'pushed') expect(list.push(7)).toBe(1);
        expect(list.update(0, 12)).toBe(12);
        expect(list.remove(0)).toBe(12);
        expect(list.value).toEqual([]);
      });
    });
  },
);

it('returns the numeric update for a fixed tuple position inside a batch', () => {
  const list = mountNumericFold('prefixItems', [7]);
  act(() => {
    list.batch(() => {
      expect(list.update(0, 12)).toBe(12);
      expect(list.value).toEqual([12]);
    });
  });
});
