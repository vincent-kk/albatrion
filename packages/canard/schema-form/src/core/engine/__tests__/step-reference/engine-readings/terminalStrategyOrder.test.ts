import { expect, it } from 'vitest';

import { startSceneRun } from '@/schema-form/core/__tests__/boundary-scenes/fixtures/utils/startSceneRun';
import { FormErrorCode, FormWarningCode } from '@/schema-form/errors';
import type { JSONSchema } from '@/schema-form/types';

import { play } from '../play';

it.each([false, true])(
  'uses the last overlapping explicit terminal flag when it is %s',
  (terminal) => {
    const schema = {
      type: 'object',
      options: { terminal: !terminal },
      properties: { n: { type: 'number', default: 3 } },
      allOf: [
        { options: { terminal: !terminal } },
        { options: { terminal } },
        { options: { omitEmpty: false } },
      ],
    } satisfies JSONSchema;
    const { root, reports, thrownErrors } = startSceneRun(
      { schema },
      { n: '2' },
    );
    expect(thrownErrors).toEqual([]);
    expect(reports).toMatchObject(
      terminal
        ? [{ code: FormWarningCode.TerminalSubtreeKeyIgnoredForForm }]
        : [],
    );
    expect(root.strategy).toBe(terminal ? 'terminal' : 'branch');
    const output = { n: terminal ? '2' : 2 };
    expect(root.outputValue).toEqual(output);
    const reference = play(schema, { n: '2' });
    expect(reference.readings.has('/n')).toBe(!terminal);
    expect(reference.readings.get('')?.output).toEqual(output);
  },
);

it('rejects explicit settings that would change strategy across gate cases', () => {
  const schema = {
    type: 'object',
    options: { terminal: false },
    properties: { n: { type: 'number' } },
    allOf: [{ controls: { active: './n === 2' }, options: { terminal: true } }],
  } satisfies JSONSchema;
  expect(() => startSceneRun({ schema }, { n: 2 })).toThrow(
    expect.objectContaining({ code: FormErrorCode.TerminalStrategyMismatch }),
  );
  expect(() => play(schema, { n: 2 })).toThrow(
    expect.objectContaining({ code: FormErrorCode.TerminalStrategyMismatch }),
  );
});

it.each([false, true])(
  'uses the later reference target terminal flag when it is %s',
  (terminal) => {
    const schema = {
      type: 'object',
      properties: {
        bag: { $ref: '#/$defs/bag', options: { terminal: !terminal } },
      },
      $defs: {
        bag: {
          type: 'object',
          options: { terminal },
          properties: { n: { type: 'number' } },
        },
      },
    } satisfies JSONSchema;
    const data = { bag: { n: '2' } };
    const { root } = startSceneRun({ schema }, data);
    const output = { bag: { n: terminal ? '2' : 2 } };
    expect(root.find('/bag')?.strategy).toBe(terminal ? 'terminal' : 'branch');
    expect(root.outputValue).toEqual(output);
    const reference = play(schema, data);
    expect(reference.readings.has('/bag/n')).toBe(!terminal);
    expect(reference.readings.get('')?.output).toEqual(output);
  },
);
