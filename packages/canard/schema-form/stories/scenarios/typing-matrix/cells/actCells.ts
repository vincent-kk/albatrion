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
      },
      {
        id: 'remove-other',
        act: 'removeOther',
        title: 'Remove an item before the focused item',
        initial: ['other', 'a', 'last'],
        from: 1,
        to: 0,
      },
      {
        id: 'move',
        act: 'move',
        title: 'Move the focused item by rotating a sibling',
        initial: ['a', 'other', 'last'],
        from: 0,
        to: 1,
      },
    ] as const
  ).flatMap(({ id, act, title, initial, from, to }) => {
    const before: FieldHandle = `/rows/${from}`;
    const moved: FieldHandle = `/rows/${to}`;
    const positions = id === 'remove-other' ? [false] : [false, true];
    return positions.map((middle) => {
      const seed = middle ? 'acde' : 'a';
      const first = seed + 'b';
      const final = middle ? 'acydeb' : 'abc';
      const offset = middle ? 2 : first.length;
      const start: string[] = [...initial];
      start[from] = seed;
      return cellFixture(
        kind,
        `array-${id}${middle ? '-middle' : ''}`,
        title + (middle ? ' with a middle caret' : ''),
        ['/rows/0', '/rows/1', '/rows/2'],
        {
          rows: { type: 'array', items: t },
        },
        { rows: start },
        [
          ...openField(before, seed.length),
          { step: 'type', text: 'b' },
          checkpoint(
            'capture first key in the original item',
            'Input refresh',
            screen(before, first, first.length),
          ),
          ...(middle ? [{ step: 'caret', offset } as const] : []),
          { step: 'act', name: act },
          { step: 'frame' },
          checkpoint(
            'the moved item owns the same focused input',
            'Input refresh',
            screen(moved, first, offset),
          ),
          observe('full array order after the membership edit'),
          { step: 'type', text: middle ? 'y' : 'c' },
          checkpoint(
            'the next key lands in the moved item',
            'Input refresh',
            screen(moved, final, 3),
          ),
          observe('full array value after typing into the moved item'),
        ],
      );
    });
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
          sameElements: { '/t': kind !== 'uncontrolled' },
          ...(kind !== 'uncontrolled'
            ? { focused: '/t', sameAsMarked: true }
            : {}),
        }),
        observe('focus and caret after the other write'),
        { step: 'type', text: 'y' },
        kind === 'builtin-controlled'
          ? checkpoint(
              'y lands in the same focused input after the write',
              'Input refresh',
              screen('/t', 'elsewherey', 10, { value: { t: 'elsewherey' } }),
            )
          : observe('whether y lands in T'),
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
            touched: { '/t': false },
          },
        ),
        checkpoint(
          'reset reflects the original reading in T',
          kind === 'uncontrolled' ? 'Reset' : 'Input refresh',
          {
            texts: { '/t': 'abcde' },
            sameElements: { '/t': kind !== 'uncontrolled' },
            ...(kind !== 'uncontrolled'
              ? { focused: '/t', sameAsMarked: true }
              : {}),
          },
        ),
        observe('focus and caret after reset'),
        { step: 'type', text: 'y' },
        kind === 'builtin-controlled'
          ? checkpoint(
              'y lands in the same focused input after reset',
              'Input refresh',
              screen('/t', 'abcdey', 6, { value: { t: 'abcdey' } }),
            )
          : observe('whether y lands in T after reset'),
      ],
    ),
  ];
}
