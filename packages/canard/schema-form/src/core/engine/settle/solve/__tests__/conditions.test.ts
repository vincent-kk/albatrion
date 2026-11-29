import { describe, expect, it } from 'vitest';

import { step } from '../../../__tests__/step-reference/step';
import { solve } from '../solve';
import { makeSolveInput } from './makeSolveInput';

/** Form with a published gate read and a conditional output option. */
const schema = {
  type: 'object',
  properties: {
    gate: { type: 'boolean' },
    text: { type: 'string' },
    dependent: { type: 'string', controls: { active: '../gate === true' } },
  },
  allOf: [
    {
      controls: { active: './gate === true' },
      properties: { text: { type: 'string', options: { omitEmpty: false } } },
    },
    {
      controls: { active: './gate === true' },
      properties: {
        text: { type: 'string', options: { omitEmpty: undefined } },
      },
    },
  ],
};

describe('Solve selects conditions and settings for their own targets', () => {
  it.each([false, true])('matches published admission with gate %s', (gate) => {
    const source = { gate, dependent: 'value', text: '' };
    const result = solve(makeSolveInput(schema, source));
    const reference = step(schema, undefined, { kind: 'load', value: source });
    expect(result.kind).toBe('solved');
    if (result.kind !== 'solved')
      throw new Error('Expected a complete solution');
    expect(result.view.output).toEqual(reference.readings.get('')?.output);
    const fields = [...result.view.fields.values()].map(
      ({ context }) => context.dataPath,
    );
    expect(fields.sort()).toEqual(
      [...reference.readings]
        .filter(([, reading]) => reading.isLive)
        .map(([path]) => path)
        .sort(),
    );
  });

  it('ignores both if branches when no predicate is supplied', () => {
    const schema = {
      type: 'object',
      properties: { gate: { type: 'boolean' } },
      if: { properties: { gate: { const: true } } },
      then: { properties: { yes: { type: 'string' } } },
      else: { properties: { no: { type: 'string' } } },
    };
    const source = { gate: true, yes: 'on', no: 'off' };
    const result = solve(makeSolveInput(schema, source));
    const reference = step(
      schema,
      undefined,
      { kind: 'load', value: source },
      {
        conditionProvider: () => undefined,
      },
    );
    expect(result.kind).toBe('solved');
    if (result.kind !== 'solved')
      throw new Error('Expected a complete solution');
    expect(result.view.output).toEqual(reference.readings.get('')?.output);
  });
});
