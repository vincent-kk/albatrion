import { expect, it } from 'vitest';

import type { BlueprintSchema } from '../../blueprint';
import { routeValidationIssues } from '../utils/route/routeValidationIssues';
import { runFieldNodeValidation } from '../utils/run/runFieldNodeValidation';
import { createRoutingTree } from './fixtures/createRoutingTree';
import { routeOracleValidators } from './fixtures/routeOracle/routeOracleValidators';

/** A reference application that raises a const error below an undefined position. */
interface Scene {
  /** How the selected schema applies the failing constraint. */
  readonly name: string;
  /** Host schema at /h, with branch zero selected by kind. */
  readonly host: Exclude<BlueprintSchema, boolean>;
  /** Value of the undefined property and the issue path it yields. */
  readonly field: { readonly name: string; readonly value: unknown };
  /** Instance path of the const issue raised by the target. */
  readonly issuePath: string;
}

/** One holder used at both authored positions by object identity. */
const sharedHolder = { patternProperties: { '^e': { $ref: '#/$defs/t' } } };

const scenes: readonly Scene[] = [
  {
    name: 'a selected branch references a subschema inside an unselected branch',
    host: {
      oneOf: [
        {
          properties: { kind: { const: 'a' } },
          patternProperties: {
            '^e': { $ref: '#/properties/h/oneOf/1/patternProperties/%5Ee' },
          },
        },
        {
          properties: { kind: { const: 'b' } },
          patternProperties: { '^e': { $ref: '#/$defs/t' } },
        },
      ],
    },
    field: { name: 'e1', value: 'x' },
    issuePath: '/h/e1',
  },
  {
    name: 'both branches use the same holder object',
    host: {
      oneOf: [
        { properties: { kind: { const: 'a' } }, allOf: [sharedHolder] },
        { properties: { kind: { const: 'b' } }, allOf: [sharedHolder] },
      ],
    },
    field: { name: 'e1', value: 'x' },
    issuePath: '/h/e1',
  },
  {
    name: 'additional properties reference the unselected branch containing the holder',
    host: {
      oneOf: [
        { properties: { kind: { const: 'a' } } },
        {
          properties: { kind: { const: 'b' } },
          patternProperties: { '^e': { $ref: '#/$defs/t' } },
        },
      ],
      additionalProperties: { $ref: '#/properties/h/oneOf/1' },
    },
    field: { name: 'zzz', value: { e1: 'x' } },
    issuePath: '/h/zzz/e1',
  },
];

for (const { name, host, field, issuePath } of scenes) {
  it.each(routeOracleValidators)(
    `shows the nested const issue when ${name} under $name`,
    async ({ create }) => {
      const root = createRoutingTree({
        jsonSchema: {
          type: 'object',
          properties: {
            h: {
              type: 'object',
              controls: { discriminator: 'kind' },
              properties: { kind: { type: 'string' } },
              ...host,
            },
          },
          $defs: { t: { const: 'abc' } },
        },
        defaultValue: { h: { kind: 'a', [field.name]: field.value } },
        validator: create(),
      });
      const issues = (await runFieldNodeValidation(root)) ?? [];
      const target = issues.find(
        (issue) => issue.keyword === 'const' && issue.dataPath === issuePath,
      );
      expect(target).toBeDefined();
      routeValidationIssues([root], issues);
      expect(root.__childrenByName__?.h?.nestedValueErrors).toContainEqual(
        target,
      );
    },
  );
}
