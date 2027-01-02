import { describe, expect, it } from 'vitest';

import type { AuthoredSchema } from '../../../../../../foundations/types/jsonSchema';
import { type Input, replayInputs } from './fixtures/replayInputs';
import { list, number, object } from './fixtures/schemaPieces';

/**
 * A row inserted without a value starts as the empty container its type allows. Nobody gave that container, so a rule may
 * replace it in the same input, while a container that the input or a default gave stays. The expected rows are the
 * answers of the Lean model, which holds only what an input or a default supplied.
 */
const text = { type: 'string' };
const numbers = list(number);
const record = object({ t: text });

/** A handler of a list writes once the list has a row, because a write to a position it lacks is reported. */
const writeWithRow =
  (written: Readonly<Record<string, unknown>>) =>
  (rows?: readonly unknown[]) => (rows?.length ? written : undefined);

/** Open a list of `items` whose handler writes `written`, and read the list after one input. */
const readAfter = (
  items: object,
  written: Readonly<Record<string, unknown>>,
  input: Input,
  rows: unknown = [],
) => {
  const inject = writeWithRow(written);
  const schema = object({ rows: list(items, { controls: { inject } }) });
  const { outputs } = replayInputs(schema as AuthoredSchema, { rows }, [input]);
  return (outputs[1] as { rows: unknown }).rows;
};

describe('a row inserted without a value', () => {
  it.each<[string, object, unknown, Input, unknown]>([
    ['a list for a pushed list', numbers, [1], { push: ['/rows'] }, [[1]]],
    [
      'nothing for a pushed list',
      numbers,
      undefined,
      { push: ['/rows'] },
      [undefined],
    ],
    [
      'nothing for a pushed object',
      record,
      undefined,
      { push: ['/rows'] },
      [undefined],
    ],
    [
      'a text for a pushed object',
      record,
      'b',
      { push: ['/rows'] },
      [undefined],
    ],
    [
      'an object for a pushed object',
      record,
      { t: 'b' },
      { push: ['/rows'] },
      [{ t: 'b' }],
    ],
    [
      'a list for an inserted list',
      numbers,
      [1],
      { insert: ['/rows', 0, undefined] },
      [[1]],
    ],
  ])('takes %s from a handler', (_name, items, written, input, expected) => {
    expect(readAfter(items, { '/rows/0': written }, input)).toEqual(expected);
  });

  it('takes a list given with the whole list around it', () => {
    expect(readAfter(numbers, { '/rows': [[1]] }, { push: ['/rows'] })).toEqual(
      [[1]],
    );
  });

  it('takes a list at a place of a tuple and before another row', () => {
    const inject = writeWithRow({ '/rows/0': [1] });
    const tuple = {
      type: 'array',
      prefixItems: [numbers],
      controls: { inject },
    };
    const { outputs } = replayInputs(
      object({ rows: tuple }) as AuthoredSchema,
      { rows: [] },
      [{ push: ['/rows'] }],
    );
    expect(outputs[1]).toEqual({ rows: [[1]] });
    expect(
      readAfter(
        numbers,
        { '/rows/0': [1] },
        { insert: ['/rows', 0, undefined] },
        [[7]],
      ),
    ).toEqual([[1], [7]]);
  });
});

describe('a row that somebody gave', () => {
  const fallback = object({ t: { ...text, default: 'd' } });
  it.each<[string, object, unknown, Input, unknown]>([
    ['an empty list of the input', numbers, [1], { push: ['/rows', []] }, [[]]],
    [
      'an empty object of the input',
      record,
      'b',
      { push: ['/rows', {}] },
      [{}],
    ],
    [
      'an empty list that is its default',
      { ...numbers, default: [] },
      [1],
      { push: ['/rows'] },
      [[]],
    ],
    [
      'an object with a default below',
      fallback,
      'b',
      { push: ['/rows'] },
      [{ t: 'd' }],
    ],
    [
      'an object with a default below that is cleared',
      fallback,
      undefined,
      { push: ['/rows'] },
      [{ t: 'd' }],
    ],
  ])('keeps %s', (_name, items, written, input, expected) => {
    expect(readAfter(items, { '/rows/0': written }, input)).toEqual(expected);
  });
});
