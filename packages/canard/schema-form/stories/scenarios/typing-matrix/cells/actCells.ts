import type { CellFixture, FieldHandle, InputKind } from '../types';
import { cellFixture } from '../utils/cellFixture';
import { checkpoint } from '../utils/checkpoint';
import { fieldSchema } from '../utils/fieldSchema';
import { observe } from '../utils/observe';
import { openField } from '../utils/openField';
import { screen } from '../utils/screen';

/**
 * Exercise array membership changes, independent writes and reset between keys.
 * @param kind - Input implementation of the edited leaf fields.
 * @returns Fixtures whose programmatic acts leave the browser focus alone.
 */
export function actCells(kind: InputKind): CellFixture[] {
  const t = fieldSchema(kind);
  const array = (
    [
      {
        id: 'unshift',
        act: 'unshift',
        title: 'Insert an item before the focused item',
        initial: ['a', 'other'],
        from: 0,
        to: 1,
        after: ['new', 'ab', 'other'],
        typed: ['new', 'abc', 'other'],
      },
      {
        id: 'remove-other',
        act: 'removeOther',
        title: 'Remove an item before the focused item',
        initial: ['other', 'a', 'last'],
        from: 1,
        to: 0,
        after: ['ab', 'last'],
        typed: ['abc', 'last'],
      },
      {
        id: 'move',
        act: 'move',
        title: 'Move the focused item by rotating a sibling',
        initial: ['a', 'other', 'last'],
        from: 0,
        to: 1,
        after: ['other', 'ab', 'last'],
        typed: ['other', 'abc', 'last'],
      },
    ] as const
  ).map(({ id, act, title, initial, from, to, after, typed }) => {
    const before: FieldHandle = `/rows/${from}`;
    const moved: FieldHandle = `/rows/${to}`;
    return cellFixture(
      kind,
      `array-${id}`,
      title,
      ['/rows/0', '/rows/1', '/rows/2'],
      {
        rows: { type: 'array', items: t },
      },
      { rows: [...initial] },
      [
        ...openField(before, 1),
        { step: 'type', text: 'b' },
        checkpoint(
          'capture first key in the original item',
          'Input refresh',
          screen(before, 'ab', 2),
        ),
        { step: 'act', name: act },
        { step: 'frame' },
        checkpoint(
          'the moved item owns the same focused input',
          'Input refresh',
          screen(moved, 'ab', 2, { value: { rows: after } }),
        ),
        { step: 'type', text: 'c' },
        checkpoint(
          'the next key lands in the moved item',
          'Input refresh',
          screen(moved, 'abc', 3, { value: { rows: typed } }),
        ),
      ],
    );
  });
  return [
    ...array,
    cellFixture(
      kind,
      'write-equal',
      'Write what T already shows between keys',
      ['/t'],
      { t },
      { t: 'abcde' },
      [
        ...openField('/t', 2),
        { step: 'type', text: 'x' },
        checkpoint(
          'first key with original tail',
          'Input refresh',
          screen('/t', 'abxcde', 3),
        ),
        { step: 'act', name: 'writeEqual' },
        { step: 'frame' },
        checkpoint(
          'equal write keeps the element and caret',
          'Input refresh',
          screen('/t', 'abxcde', 3, { value: { t: 'abxcde' } }),
        ),
        { step: 'type', text: 'y' },
        checkpoint(
          'next key lands at the same caret',
          'Input refresh',
          screen('/t', 'abxycde', 4, { value: { t: 'abxycde' } }),
        ),
      ],
    ),
    cellFixture(
      kind,
      'write-other',
      'Write another value — caret and next key undecided',
      ['/t'],
      { t },
      { t: 'abcde' },
      [
        ...openField('/t', 2),
        { step: 'type', text: 'x' },
        checkpoint(
          'first key with original tail',
          'Input refresh',
          screen('/t', 'abxcde', 3),
        ),
        { step: 'act', name: 'writeOther' },
        { step: 'frame' },
        checkpoint('other write is reflected in T', 'Input refresh', {
          value: { t: 'elsewhere' },
          texts: { '/t': 'elsewhere' },
          sameElements: { '/t': kind === 'controlled' },
          ...(kind === 'controlled'
            ? { focused: '/t', sameAsMarked: true }
            : {}),
        }),
        observe('focus and caret after the other write'),
        { step: 'type', text: 'y' },
        observe('whether y lands in T'),
      ],
    ),
    cellFixture(
      kind,
      'reset',
      'Reset between keys — destination of focus undecided',
      ['/t'],
      { t },
      { t: 'abcde' },
      [
        ...openField('/t', 2),
        { step: 'type', text: 'x' },
        checkpoint(
          'first key with original tail',
          'Input refresh',
          screen('/t', 'abxcde', 3),
        ),
        { step: 'act', name: 'reset' },
        { step: 'frame' },
        checkpoint(
          'reset restores the original reading and interaction state',
          'Reset',
          {
            value: { t: 'abcde' },
            texts: { '/t': 'abcde' },
            touched: { '/t': false },
            sameElements: { '/t': kind === 'controlled' },
          },
        ),
        observe('focus and caret after reset'),
        { step: 'type', text: 'y' },
        observe('whether y lands in T after reset'),
      ],
    ),
  ];
}
