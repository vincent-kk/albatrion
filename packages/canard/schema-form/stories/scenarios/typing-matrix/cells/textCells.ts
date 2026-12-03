import type { CellFixture, InputKind } from '../types';
import { cellFixture } from '../utils/cellFixture';
import { checkpoint } from '../utils/checkpoint';
import { fieldSchema } from '../utils/fieldSchema';
import { observe } from '../utils/observe';
import { openField } from '../utils/openField';
import { screen } from '../utils/screen';

/**
 * Exercise ordinary edits, native number drafts, and the plain Korean IME path.
 * @param kind - Input implementation used by every leaf in a cell.
 * @returns Independent fixtures with the original typed text and caret offsets.
 */
export function textCells(kind: InputKind): CellFixture[] {
  const t = fieldSchema(kind);
  return [
    cellFixture(
      kind,
      'plain-end',
      'Type at the end',
      ['/t'],
      { t },
      { t: 'abcde' },
      [
        ...openField('/t', 5),
        { step: 'type', text: 'x' },
        checkpoint(
          'append x',
          'Input refresh',
          screen('/t', 'abcdex', 6, { value: { t: 'abcdex' } }),
        ),
        { step: 'type', text: 'y' },
        checkpoint(
          'append y',
          'Input refresh',
          screen('/t', 'abcdexy', 7, { value: { t: 'abcdexy' } }),
        ),
      ],
    ),
    cellFixture(
      kind,
      'plain-middle',
      'Insert and backspace in the middle',
      ['/t'],
      { t },
      { t: 'abcde' },
      [
        ...openField('/t', 2),
        { step: 'type', text: 'x' },
        checkpoint(
          'insert x',
          'Input refresh',
          screen('/t', 'abxcde', 3, { value: { t: 'abxcde' } }),
        ),
        { step: 'type', text: 'y' },
        checkpoint(
          'insert y',
          'Input refresh',
          screen('/t', 'abxycde', 4, { value: { t: 'abxycde' } }),
        ),
        { step: 'press', key: 'Backspace' },
        checkpoint(
          'delete previous key, keep tail',
          'Input refresh',
          screen('/t', 'abxcde', 3, { value: { t: 'abxcde' } }),
        ),
      ],
    ),
    cellFixture(
      kind,
      'number',
      kind === 'controlled'
        ? 'Controlled number text — draft and caret undecided'
        : 'Native number — draft display and caret availability undecided',
      ['/t'],
      {
        t: fieldSchema(kind, { type: 'number' }),
      },
      {},
      [
        ...openField('/t'),
        { step: 'press', key: 'End' },
        { step: 'type', text: '1' },
        ...(kind !== 'controlled'
          ? [
              checkpoint('read numeric 1', 'No draft in the engine', {
                texts: { '/t': '1' },
                value: { t: 1 },
              }),
            ]
          : []),
        observe('text, value and caret after 1'),
        { step: 'type', text: '.' },
        observe('text, value and caret after decimal point'),
        { step: 'type', text: '5' },
        ...(kind !== 'controlled'
          ? [
              checkpoint(
                'fraction continues the native draft',
                'No draft in the engine',
                {
                  texts: { '/t': '1.5' },
                  value: { t: 1.5 },
                  ...(kind === 'builtin-controlled'
                    ? {
                        focused: '/t',
                        sameAsMarked: true,
                        sameElements: { '/t': true },
                      }
                    : {}),
                },
              ),
            ]
          : []),
        observe('text, value and caret after 5'),
        ...(kind === 'builtin-controlled'
          ? []
          : ([
              { step: 'press', key: 'Backspace' },
              observe('text, value and caret after deleting the 5'),
              { step: 'press', key: 'Backspace' },
              ...(kind === 'uncontrolled'
                ? [
                    checkpoint(
                      'remove the draft point and keep 1',
                      'No draft in the engine',
                      {
                        texts: { '/t': '1' },
                        value: { t: 1 },
                      },
                    ),
                  ]
                : []),
              observe('text, value and caret after the second backspace'),
            ] as const)),
      ],
    ),
    cellFixture(
      kind,
      'ime-plain',
      'Commit Korean text in two compositions',
      ['/t'],
      { t },
      {},
      [
        ...openField('/t', 0),
        { step: 'compose', text: '한글' },
        { step: 'frame' },
        checkpoint(
          'commit 한글 intact',
          'Input refresh',
          screen('/t', '한글', 2, { value: { t: '한글' } }),
        ),
        { step: 'compose', text: ' 입력' },
        { step: 'frame' },
        checkpoint(
          'append 입력 once',
          'Input refresh',
          screen('/t', '한글 입력', 5, { value: { t: '한글 입력' } }),
        ),
      ],
    ),
    cellFixture(
      kind,
      'ime-plain-middle',
      'Commit Korean text at a middle caret',
      ['/t'],
      { t },
      { t: 'abcde' },
      [
        ...openField('/t', 2),
        { step: 'compose', text: '한글' },
        { step: 'frame' },
        checkpoint(
          'middle composition preserves the tail and caret',
          'Input refresh',
          screen('/t', 'ab한글cde', 4, { value: { t: 'ab한글cde' } }),
        ),
        { step: 'compose', text: ' 입력' },
        { step: 'frame' },
        checkpoint(
          'second middle composition inserts once before the tail',
          'Input refresh',
          screen('/t', 'ab한글 입력cde', 7, { value: { t: 'ab한글 입력cde' } }),
        ),
      ],
    ),
  ];
}
