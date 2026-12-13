import type { ProbeForm } from '../types';

/**
 * Exercise differences visible only in the order of diagnostic or departure calls.
 * @param seed - Starting numeric input for the failing batch
 * @returns A failing batch and two registered resolver traversal forms
 */
export function orderForms(seed: number): ProbeForm[] {
  const string = { type: 'string' };
  const active = '../open === true';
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
              injectTo: (value: unknown) => {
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
    ...[false, true].map((nested): ProbeForm => ({
      name: nested
        ? 'registered-departures-parent-child-and-sibling'
        : 'registered-departures-siblings',
      schema: {
        type: 'object',
        properties: {
          open: { type: 'boolean' },
          z: nested
            ? { type: 'object', controls: { active }, properties: { m: string } }
            : { ...string, controls: { active } },
          a: { ...string, controls: { active, inactiveValue: () => undefined } },
        },
      },
      data: { open: true, z: nested ? { m: 'm' } : 'z', a: 'a' },
      inactiveResolvers: ['/a', ...(nested ? ['/z/m'] : []), '/z', '/z'].map(
        (path) => ({ path, resolve: () => undefined }),
      ),
      operations: [{ path: '/open', value: false }],
    })),
  ];
}
