import { expect, it } from 'vitest';

import { observeBoundaryScene } from '@/schema-form/core/__tests__/boundary-scenes/fixtures/utils/observeBoundaryScene';

import { catalogue } from '../scene-comparison/catalogue';

it.each([
  [
    'order attack M3',
    {
      thrown: [],
      'value /h': { kind: 'num', val: 'FORTY-TWO' },
      'value /items': [{ tag: 'INIT' }],
    },
  ],
  [
    'order attack N5',
    {
      thrown: [],
      'value /box': { sub: 'HELLO' },
      'value /kind': 'obj',
      'value /u': 'DONE',
    },
  ],
  [
    'pass attack P2',
    { thrown: [], 'value /h': { kind: 'num', val: 'FORTY-TWO' } },
  ],
  ['stage attack F3', { thrown: [], 'value /k': 1, 'value /h/val': undefined }],
  [
    'order attack M5B',
    { thrown: [], 'value /x': 1, 'value /u/tag': 1, 'find /u/e': true },
  ],
] as const)(
  'reads the current engine’s unselected disjunctive declarations in %s',
  async (line, readings) => {
    const entry = catalogue.find((entry) => entry.line === line);
    if (!entry) throw new Error('Missing scene ' + line);
    const probes =
      line === 'order attack M5B' ? Object.keys(readings) : entry.scene.probes;
    const actual = await observeBoundaryScene({ ...entry.scene, probes });
    expect(actual.sequential).toEqual(readings);
  },
);
