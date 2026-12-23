import { it } from 'vitest';

import { conflictSourceForms } from '../../fixtures/conflictSourceForms';
import { compareLiteralKindHistory } from './fixtures/compareLiteralKindHistory';

it.each(conflictSourceForms)(
  'keeps the first container kind, source and lifetime through $name',
  ({ name, schema, data, path }) => {
    const expected = name.endsWith('array first')
      ? ([
          ['array'],
          'array',
          // An array item its kind cannot read is vacant; a named field shows its empty container.
          name.startsWith('item') ? undefined : [],
          true,
        ] as const)
      : ([['object'], 'object', { x: 1 }] as const);
    compareLiteralKindHistory({
      name,
      schema,
      path,
      keepsSource: true,
      source: { ...data, b: false },
      writes: [
        { path: '/b', value: true },
        { path: '/b', value: false },
      ],
      expected: [expected, expected, expected],
    });
  },
);
