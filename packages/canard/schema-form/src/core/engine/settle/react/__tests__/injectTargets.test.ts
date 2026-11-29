import { expect, it } from 'vitest';

import { FormErrorCode } from '@/schema-form/errors';
import { parseStandardPointer } from '@/schema-form/helpers/jsonPointer';

import { pointer } from '../../../__tests__/step-reference/pointer';
import { collectInjects } from '../utils/injects/collectInjects';
import { makeInjectionView } from './fixtures/makeInjectionView';
import { makeReactionView } from './fixtures/makeReactionView';

it('keeps absolute and relative at signs as literal destination names', () => {
  const view = makeInjectionView(true, [() => ({ '/x/@': 1, '@': 2 })]);
  const { writes } = collectInjects(makeReactionView(), view).collectWrites();

  expect(pointer('/source', '/x/@')).toBe('/x/@');
  expect(pointer('/source', '@')).toBe('/source/@');
  expect(writes.map(({ target }) => target)).toEqual([
    { segments: ['x', '@'] },
    { segments: ['source', '@'] },
  ]);
});

it.each([
  ['empty string denotes the root', '', []],
  ['fragment root denotes the root', '#', []],
  ['absolute dot stays a name', '/a/./b', ['a', '.', 'b']],
  ['absolute double dot stays a name', '/a/../b', ['a', '..', 'b']],
  ['relative dot stays at the current field', '.', ['source']],
  ['relative parent removes one name', '../a', ['a']],
  ['relative parent preserves a trailing empty name', '../', ['']],
  ['relative star stays a name', '*', ['source', '*']],
  ['JSON Pointer escapes decode once', 'a~1b/~0', ['source', 'a/b', '~']],
  ['fragment percent spellings stay names', '#/x/%40', ['x', '%40']],
] as const)('%s in a returned destination', (_label, destination, segments) => {
  const view = makeInjectionView(true, [() => ({ [destination]: 1 })]);
  const { writes, evaluations } = collectInjects(
    makeReactionView(),
    view,
  ).collectWrites();

  expect(parseStandardPointer(pointer('/source', destination))).toEqual(
    segments,
  );
  expect(writes.map(({ target }) => target)).toEqual([{ segments }]);
  expect(evaluations[0].error).toBeUndefined();
});

it('rejects a path above the root as a failure of its handler occurrence', () => {
  const view = makeInjectionView(true, [
    () => ({ '/before': 1, '../../../up': 2 }),
    () => ({ '/other': 3 }),
  ]);
  const { writes, evaluations } = collectInjects(
    makeReactionView(),
    view,
  ).collectWrites();

  expect(() => pointer('/source', '../../../up')).toThrow('path: ../../../up');
  expect(writes.map(({ target }) => target)).toEqual([{ segments: ['other'] }]);
  expect(evaluations[0]).toMatchObject({
    instance: view.injects[0].rule.instance,
    declaration: view.injects[0].rule.declaration,
    error: {
      code: FormErrorCode.ExpressionThrew,
      details: { cause: expect.any(RangeError) },
    },
  });
  expect(evaluations[1].error).toBeUndefined();
});
