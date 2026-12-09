import { expect, it } from 'vitest';

import { ajvConditionProvider } from '../../../__tests__/step-reference/ajvConditionProvider';
import { step } from '../../../__tests__/step-reference/step';
import { solve } from '../solve';
import { makeSolveInput } from './makeSolveInput';

it.each(['active', 'if'] as const)(
  'selects a recursive item’s contributions to its own children with %s',
  (form) => {
    const contribution = {
      properties: {
        children: { items: { properties: { value: { minLength: 3 } } } },
      },
    };
    const schema = {
      type: 'array',
      items: { $ref: '#/$defs/item' },
      $defs: {
        item: {
          type: 'object',
          properties: {
            kind: { type: 'string' },
            value: { type: 'string' },
            children: { type: 'array', items: { $ref: '#/$defs/item' } },
          },
          ...(form === 'if'
            ? {
                if: {
                  properties: { kind: { const: 'strict' } },
                  required: ['kind'],
                },
                then: contribution,
              }
            : {
                allOf: [
                  {
                    controls: { active: "./kind === 'strict'" },
                    ...contribution,
                  },
                ],
              }),
        },
      },
    };
    const value = [
      {
        kind: 'strict',
        value: 'a',
        children: [
          {
            kind: 'loose',
            value: 'a',
            children: [{ kind: 'loose', value: 'a' }],
          },
        ],
      },
      {
        kind: 'loose',
        value: 'a',
        children: [
          {
            kind: 'strict',
            value: 'a',
            children: [{ kind: 'loose', value: 'a' }],
          },
        ],
      },
    ];
    const conditionProvider = ajvConditionProvider();
    const expected = step(
      schema,
      undefined,
      { kind: 'load', value },
      {
        conditionProvider,
      },
    );
    const actual = solve({
      ...makeSolveInput(schema, value),
      predicate: (condition, host) => conditionProvider(condition)?.(host),
    });
    if (actual.kind !== 'solved') throw Error('Expected a complete solution');
    const fields = new Map(
      [...actual.view.fields.values()].map(({ context }) => [
        context.dataPath,
        context.jsonSchema,
      ]),
    );
    for (const path of [
      '/0/children/0/value',
      '/0/children/0/children/0/value',
      '/1/children/0/value',
      '/1/children/0/children/0/value',
    ]) {
      const reference =
        expected.state.committedCallbacks?.schemas.get(path)?.jsonSchema;
      const engine = fields.get(path);
      if (typeof reference !== 'object' || typeof engine !== 'object')
        throw Error('Expected schemas for ' + path);
      expect(engine.minLength, path).toBe(reference.minLength);
    }
  },
);
