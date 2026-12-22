import type { ProbeForm } from '../types';

/**
 * Exercise differences visible only in the order of diagnostics.
 * @param seed - Starting numeric input for the failing batch
 * @returns A failing batch
 */
export function orderForms(seed: number): ProbeForm[] {
  const string = { type: 'string' };
  const fail = (): never => {
    throw new Error('ordered declaration failure');
  };
  return [
    {
      name: 'ordered-reports-in-batch-members',
      schema: {
        type: 'object',
        properties: {
          flag: { type: 'number' },
          z: {
            ...string,
            controls: {
              inject: (value: unknown) => {
                if (value === 'fail') fail();
              },
            },
          },
          a: {
            type: 'number',
            controls: { derived: '../flag > 0 ? @.fail() : 0' },
          },
        },
      },
      data: { flag: 0, z: 'ok' },
      context: { fail },
      operations: [
        {
          kind: 'batch',
          writes: [
            { path: '', merge: true, value: { flag: seed, z: 'fail' } },
            { path: '/flag', value: seed + 1 },
          ],
        },
      ],
    },
  ];
}
