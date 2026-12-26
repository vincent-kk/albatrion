import { it } from 'vitest';

import { conflictSourceForms } from '../../fixtures/conflictSourceForms';
import { compareLiteralKindHistory } from './fixtures/compareLiteralKindHistory';

it.each(conflictSourceForms)(
  'keeps the first container kind, source and lifetime without a value through $name',
  ({ name, schema, data, path }) => {
    const isArrayFirst = name.endsWith('array first');
    // One declaration alone reads the object, or not at all as an array.
    const alone = isArrayFirst
      ? ([['array'], 'array', undefined, true] as const)
      : ([['object'], 'object', { x: 1 }] as const);
    const kind = isArrayFirst ? 'array' : 'object';
    const conflict = [[kind], kind, undefined, true] as const;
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
      expected: [alone, conflict, alone],
    });
  },
);
