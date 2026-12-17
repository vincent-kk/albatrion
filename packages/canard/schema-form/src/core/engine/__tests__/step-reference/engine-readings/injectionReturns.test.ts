import { expect, it, vi } from 'vitest';

import { startSceneRun } from '@/schema-form/core/__tests__/boundary-scenes/fixtures/utils/startSceneRun';

it.each([
  { returned: null, name: 'null' },
  { returned: undefined, name: 'undefined' },
  { returned: {}, name: 'an empty object' },
  { returned: { '/target': undefined }, name: 'an undefined entry value' },
])(
  'fires without writing or reporting when a handler returns $name',
  ({ returned }) => {
    const receive = vi.fn((_value: unknown) => returned);
    const { root, reports, thrownErrors } = startSceneRun(
      {
        schema: {
          type: 'object',
          properties: {
            source: { type: 'string', controls: { injectTo: receive } },
            target: { type: 'string' },
          },
        },
      },
      { source: 'before', target: 'kept' },
    );
    const source = root.find('/source');
    if (!source) throw new Error('Expected a live handler source');
    expect(thrownErrors).toEqual([]);
    expect(() => source.setValue('after')).not.toThrow();
    expect(root.outputValue).toEqual({ source: 'after', target: 'kept' });
    expect(receive.mock.calls.map(([value]) => value)).toEqual([
      'before',
      'after',
    ]);
    expect(reports).toEqual([]);
  },
);
