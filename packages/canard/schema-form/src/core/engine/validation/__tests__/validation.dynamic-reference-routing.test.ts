import { plugin as ajv8 } from '@canard/schema-form-ajv8-plugin';
import { assert, expect, it } from 'vitest';

import { readFieldNodeErrors } from '../utils/read/readFieldNodeErrors';
import { routeValidationIssues } from '../utils/route/routeValidationIssues';
import { runFieldNodeValidation } from '../utils/run/runFieldNodeValidation';
import { createRoutingTree } from './fixtures/createRoutingTree';

const reference = { $ref: '#/definitions/short' };

it.each([
  {
    keyword: 'additionalProperties',
    constraint: { additionalProperties: reference },
  },
  {
    keyword: 'patternProperties',
    constraint: { patternProperties: { '^extra': reference } },
  },
])(
  'shows an inline $keyword reference issue only when its oneOf branch is selected',
  async ({ constraint }) => {
    for (const selected of [false, true]) {
      const root = createRoutingTree({
        jsonSchema: {
          type: 'object',
          definitions: { short: { type: 'string', maxLength: 2 } },
          properties: {
            host: {
              type: 'object',
              controls: { discriminator: 'kind' },
              oneOf: [
                {
                  properties: {
                    kind: { const: 'plain' },
                    value: { type: 'string', minLength: 3 },
                  },
                },
                {
                  properties: { kind: { const: 'checked' } },
                  ...constraint,
                },
              ],
            },
          },
        },
        defaultValue: {
          host: selected
            ? { kind: 'checked', extra: 'long' }
            : { kind: 'plain', value: 'x', extra: 'long' },
        },
        validator: ajv8.validator,
      });
      const host = root.__childrenByName__?.host;
      assert.isDefined(host);
      expect(host.__childrenByName__?.extra).toBeUndefined();
      const issues = await runFieldNodeValidation(root);
      assert.isNotNull(issues);
      const issue = issues.find(
        ({ dataPath, keyword }) =>
          dataPath === '/host/extra' && keyword === 'maxLength',
      );
      assert.isDefined(issue);

      routeValidationIssues([root], issues);
      const nodes = [root];
      for (const node of nodes) nodes.push(...(node.children ?? []));
      expect(
        nodes
          .filter((node) => node.nestedValueErrors.includes(issue))
          .map((node) => node.path),
        selected ? 'selected branch' : 'unselected branch',
      ).toEqual(selected ? ['/host'] : []);
      expect(nodes.flatMap(readFieldNodeErrors)).not.toContainEqual(issue);
    }
  },
);
