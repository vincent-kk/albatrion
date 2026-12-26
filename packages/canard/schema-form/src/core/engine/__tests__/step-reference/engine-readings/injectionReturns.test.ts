import { expect, it, vi } from 'vitest';

import { startSceneRun } from '@/schema-form/core/__tests__/boundary-scenes/fixtures/utils/startSceneRun';

it.each([
  { returned: null, name: 'null' },
  { returned: undefined, name: 'undefined' },
  { returned: {}, name: 'an empty object' },
])(
  'fires without writing or reporting when a handler returns $name',
  ({ returned }) => {
    const receive = vi.fn((_value: unknown) => returned);
    const { root, reports, thrownErrors } = startSceneRun(
      {
        schema: {
          type: 'object',
          properties: {
            source: { type: 'string', controls: { inject: receive } },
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

it('clears a target whose returned entry is undefined', () => {
  const { root, reports } = startSceneRun(
    {
      schema: {
        type: 'object',
        properties: {
          source: {
            type: 'string',
            controls: {
              inject: (value: unknown) =>
                value === 'after' ? { '/target': undefined } : undefined,
            },
          },
          target: { type: 'string' },
        },
      },
    },
    { source: 'before', target: 'kept' },
  );
  root.find('/source')!.setValue('after');
  expect(root.outputValue).toEqual({ source: 'after' });
  expect(reports).toEqual([]);
});
