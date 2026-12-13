import { expect, it } from 'vitest';

import { play } from '../../../__tests__/step-reference/play';
import { readHandlerContext } from '../../utils/readings/readHandlerContext';
import { solve } from '../solve';
import { makeSolveInput } from './makeSolveInput';

it('binds the field address and complete handler metadata independently of the rule address', () => {
  const contexts: unknown[] = [];
  const schema = {
    type: 'object',
    properties: {
      box: {
        type: 'object',
        properties: {
          write: {
            type: 'string',
            controls: { injectTo: () => ({ '/target': 'returned' }) },
          },
          read: {
            type: ['string', 'number'],
            controls: {
              injectTo: (_value: unknown, context: unknown) => {
                contexts.push(context);
              },
            },
          },
        },
        allOf: [
          {
            controls: { active: true },
            properties: { read: { type: 'number', minimum: 1 } },
          },
        ],
      },
      target: { type: 'string' },
    },
  };
  const input = { box: { write: 'start', read: '3' } };
  play(schema, input);
  expect(contexts).toHaveLength(1);

  const result = solve(makeSolveInput(schema, input));
  if (result.kind !== 'solved') throw Error('Expected a complete solution');
  const attachment = result.view.injects.find(
    ({ context }) => context.dataPath === '/box/read',
  );
  expect(attachment?.rule.schemaPath).toBe(
    '#/properties/box/properties/read/controls/injectTo',
  );
  if (!attachment) throw new Error('Expected the attachment of /box/read');
  expect(readHandlerContext(result.view, attachment.rule.instance)).toEqual(contexts[0]);
});

it('publishes the options of every selected declaration merged into the handler schema, as the reference does', () => {
  const contexts: unknown[] = [];
  const schema = {
    type: 'object',
    properties: {
      gate: { type: 'boolean' },
      list: {
        type: 'array',
        items: { type: 'number' },
        options: { omitEmpty: false, omitTrailingEmpty: false },
        controls: {
          injectTo: (_value: unknown, context: unknown) => {
            contexts.push(context);
          },
        },
      },
    },
    allOf: [
      {
        controls: { active: './gate === true' },
        properties: { list: { options: { omitTrailingEmpty: true } } },
      },
    ],
  };
  const input = { gate: true, list: [1] };
  play(schema, input);
  expect(contexts).toHaveLength(1);
  expect(Reflect.get(Object(contexts[0]), 'jsonSchema')).toMatchObject({
    options: { omitEmpty: false, omitTrailingEmpty: true },
  });

  const result = solve(makeSolveInput(schema, input));
  if (result.kind !== 'solved') throw Error('Expected a complete solution');
  const attachment = result.view.injects.find(
    ({ context }) => context.dataPath === '/list',
  );
  expect(attachment?.context.jsonSchema).toEqual(
    Reflect.get(Object(contexts[0]), 'jsonSchema'),
  );
});
