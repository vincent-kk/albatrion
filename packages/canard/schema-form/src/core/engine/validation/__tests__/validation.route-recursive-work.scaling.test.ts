import { expect, it } from 'vitest';

import { readFieldNodeErrors } from '../utils/read/readFieldNodeErrors';
import { routeValidationIssues } from '../utils/route/routeValidationIssues';
import { createRoutingTree } from './fixtures/createRoutingTree';

it.each([1, 100])(
  'does not scan %i unrelated rows for a root branch issue',
  (count) => {
    const root = createRoutingTree({
      jsonSchema: {
        type: 'object',
        controls: { discriminator: 'kind' },
        properties: {
          kind: { type: 'string' },
          value: { type: 'string' },
          rows: {
            type: 'array',
            items: {
              type: 'object',
              properties: { a: { type: 'string' }, b: { type: 'string' } },
            },
          },
        },
        oneOf: [
          { properties: { kind: { const: 'x' }, value: { minLength: 3 } } },
          { properties: { kind: { const: 'y' }, value: { minLength: 5 } } },
        ],
      },
      defaultValue: {
        kind: 'x',
        value: 'a',
        rows: Array.from({ length: count }, () => ({ a: 'a', b: 'b' })),
      },
    });
    const issue = {
      dataPath: '/value',
      schemaPath: '#/oneOf/1/properties/value/minLength',
    };
    routeValidationIssues([root], [issue]);
    expect(readFieldNodeErrors(root.__childrenByName__!.value)).toEqual([]);
  },
);
