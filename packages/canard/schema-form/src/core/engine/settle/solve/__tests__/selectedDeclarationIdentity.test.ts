import { expect, it } from 'vitest';

import { step } from '../../../__tests__/step-reference/step';
import { solve } from '../solve';
import { makeSolveInput } from './makeSolveInput';

it('keeps the selected tag contribution distinct from a validation hint at its same address', () => {
  const schema = {
    type: 'object',
    controls: { discriminator: 'kind' },
    properties: { kind: { type: 'string' }, value: { type: 'string' } },
    oneOf: [
      { properties: { kind: { const: 'x' }, value: { minLength: 3 } } },
      { properties: { kind: { const: 'y' }, value: { minLength: 5 } } },
    ],
  };
  const value = { kind: 'x', value: 'a' };
  const input = makeSolveInput(schema, value);
  const expected = step(schema, undefined, { kind: 'load', value });
  const result = solve(input);
  if (result.kind !== 'solved') throw Error('Expected a complete solution');
  expect(result.view.output).toEqual(expected.readings.get('')?.output);
  const record = [...result.view.fields.values()].find(
    (field) => field.context.dataPath === '/kind',
  );
  expect(record?.types).toEqual(expected.readings.get('/kind')?.types);
  const declarations = input.blueprint.root.childEntries.find(
    ({ name }) => name === 'kind',
  )?.declarations;
  const samePath = declarations?.filter(
    ({ schemaPath }) => schemaPath === '#/oneOf/1/properties/kind',
  );
  expect(samePath).toHaveLength(2);
  expect(record?.selectedDeclarationIds).toContain(
    samePath?.find(({ gates }) => gates.length === 0)?.id,
  );
  expect(record?.selectedDeclarationIds).not.toContain(
    samePath?.find(({ gates }) => gates.length > 0)?.id,
  );
});
