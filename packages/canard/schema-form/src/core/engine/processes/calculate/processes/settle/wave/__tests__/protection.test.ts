import { describe, expect, it } from 'vitest';

import { FormErrorCode } from '@/schema-form/errors';

import type { AuthoredSchema } from '../../../../../../foundations/types/jsonSchema';
import { fireHandler } from './fixtures/fireHandler';
import { applyInput, replayInputs } from './fixtures/replayInputs';

const number = { type: 'number' } as const;

/** A form whose `t` writes to a neighbour as soon as it has a value. */
const writing = (
  properties: Record<string, object>,
  write: (value: unknown) => Record<string, unknown>,
) =>
  ({
    type: 'object',
    properties: {
      t: {
        ...number,
        controls: {
          inject: (value: unknown) =>
            value === undefined ? undefined : write(value),
        },
      },
      ...properties,
    },
  }) as AuthoredSchema;

describe('a value that came with its field', () => {
  it('keeps a default when a later wave of the same input changes what the formula reads', () => {
    const { outputs } = replayInputs(
      writing(
        {
          a: number,
          b: { ...number, default: 5, controls: { derived: '../a * 2' } },
        },
        () => ({ '../a': 7 }),
      ),
      { t: 1 },
      [{ set: ['/a', 3] }],
    );
    expect(outputs).toEqual([
      { t: 1, a: 7, b: 5 },
      { t: 1, a: 3, b: 6 },
    ]);
  });

  it('keeps loaded rows and their number against a handler, until the next input', () => {
    const { outputs } = replayInputs(
      writing({ rows: { type: 'array', items: number } }, (value) => ({
        '../rows': [9, 9, value],
      })),
      { t: 1, rows: [1, 2] },
      [{ set: ['/t', 2] }],
    );
    expect(outputs).toEqual([
      { t: 1, rows: [1, 2] },
      { t: 2, rows: [9, 9, 2] },
    ]);
  });

  /** The position is gone when its entry is written, so the entry is void and reported, whatever protection keeps. */
  const missing = (cause: string) => ({
    code: FormErrorCode.InjectTargetMissing,
    details: { cause },
  });

  it.each([
    // The loaded rows keep their number, but the second write goes to a row the first one has dropped.
    ['load', [1, undefined, 3]],
    ['write', [9]],
  ] as const)(
    'is not written past the length another write of the wave asks for, at a %s',
    (first, rows) => {
      const { output, error } = fireHandler(
        { rows: { type: 'array', items: number } },
        { rows: [1, null, 3] },
        { '/rows': [9], '/rows/1': 5 },
        first,
      );
      expect(output).toEqual({ rows });
      expect(error).toMatchObject(missing('/rows/1'));
    },
  );

  it('is not written past that length inside a written object either', () => {
    const o = {
      type: 'object',
      properties: { rows: { type: 'array', items: number }, x: number },
    };
    const { output, error } = fireHandler(
      { o },
      { o: { rows: [1, null, 3] } },
      { '/o': { rows: [9], x: 1 }, '/o/rows/1': 5 },
      'load',
    );
    expect(output).toEqual({ o: { rows: [1, undefined, 3], x: 1 } });
    expect(error).toMatchObject(missing('/o/rows/1'));
  });

  it('keeps the loaded keys of an object, undeclared ones included, and lets a handler fill the rest', () => {
    const { outputs } = replayInputs(
      writing(
        { o: { type: 'object', properties: { p: number, q: number } } },
        () => ({ '../o': { p: 9, q: 9, x: 9 } }),
      ),
      { t: 1, o: { p: 1, x: 1 } },
      [{ set: ['/t', 2] }],
    );
    expect(outputs).toEqual([
      { t: 1, o: { p: 1, q: 9, x: 1 } },
      { t: 2, o: { p: 9, q: 9, x: 9 } },
    ]);
  });
});

describe('the first observation of a formula', () => {
  const schema: AuthoredSchema = {
    type: 'object',
    properties: {
      a: number,
      b: {
        ...number,
        controls: { derived: '../a === undefined ? missing.name : ../a' },
      },
    },
  };

  it('does not run the formula of a field that has a value, so nothing is reported', () => {
    const { root, outputs } = replayInputs(schema, { b: 5 }, [
      { set: ['/a', 2] },
    ]);
    expect(outputs).toEqual([{ b: 5 }, { a: 2, b: 2 }]);
    expect(root.diagnostics?.status).toBe('stable');
    expect(replayInputs(schema, { b: 5 }, []).root.diagnostics?.status).toBe(
      'stable',
    );
  });

  it('runs the formula of an empty field, which reports what it throws', () => {
    expect(() => replayInputs(schema, {}, [])).toThrow(
      expect.objectContaining({ code: FormErrorCode.ExpressionThrew }),
    );
  });

  it('does not run again a formula that threw when its field comes back with a value', () => {
    const { root } = replayInputs(
      {
        type: 'object',
        properties: {
          on: number,
          flag: { ...number, controls: { derived: '../on' } },
          text: { type: 'string' },
          size: {
            ...number,
            controls: { derived: '(../text).length', active: '../flag !== 1' },
          },
        },
      },
      { on: 2, text: 'ab' },
      [],
    );
    expect(() => applyInput(root, { set: ['/text', undefined] })).toThrow(
      expect.objectContaining({ code: FormErrorCode.ExpressionThrew }),
    );
    // The first step hides the field, and the next wave shows it again.
    applyInput(root, { merge: { on: 0, flag: 1 } });
    expect(root.outputValue).toEqual({ on: 0, flag: 0, size: 2 });
    expect(root.diagnostics?.status).toBe('stable');
  });
});

/** The results are the answers of the Lean model. */
it('gives an object a value when a rule clears an empty field of it', () => {
  const o = { type: 'object', properties: { b: number } };
  const { root } = replayInputs(
    writing({ o }, (value) => (value === 1 ? { '../o/b': undefined } : {})),
    { t: 0 },
    [],
  );
  expect(root.find('/o')!.value).toBeUndefined();
  root.find('/t')!.setValue(1);
  expect(root.find('/o')!.value).toEqual({});
});
