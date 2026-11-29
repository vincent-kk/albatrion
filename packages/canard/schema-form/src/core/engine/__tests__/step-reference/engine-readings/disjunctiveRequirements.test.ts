import { expect, it } from 'vitest';

import { observeBoundaryScene } from '@/schema-form/core/__tests__/boundary-scenes/fixtures/utils/observeBoundaryScene';

import { catalogue } from '../scene-comparison/catalogue';

it.each([
  [
    'event-rules/injection-reaches-shaped-item-and-branch',
    {
      thrown: [],
      'value /h': { kind: 'num', val: 'FORTY-TWO' },
      'value /items': [{ tag: 'INIT' }],
    },
  ],
  [
    'event-rules/injection-writes-into-derived-selected-branch',
    {
      thrown: [],
      'value /box': { sub: 'HELLO' },
      'value /kind': 'obj',
      'value /u': 'DONE',
    },
  ],
  [
    'event-rules/injection-survives-derived-branch-switch',
    { thrown: [], 'value /h': { kind: 'num', val: 'FORTY-TWO' } },
  ],
  [
    'event-rules/first-injection-target-rebinds-second-target',
    { thrown: [], 'value /k': 1, 'value /h/val': undefined },
  ],
  [
    'settlement/branch-injection-feedback-settles',
    { thrown: [], 'value /x': 1, 'value /u/tag': 1, 'find /u/e': true },
  ],
] as const)(
  'reads the current engine’s unselected disjunctive declarations in %s',
  async (line, readings) => {
    const entry = catalogue.find((entry) => entry.line === line);
    if (!entry) throw new Error('Missing scene ' + line);
    const probes =
      line === 'settlement/branch-injection-feedback-settles'
        ? Object.keys(readings)
        : entry.scene.probes;
    const actual = await observeBoundaryScene({ ...entry.scene, probes });
    expect(actual.sequential).toEqual(readings);
  },
);
