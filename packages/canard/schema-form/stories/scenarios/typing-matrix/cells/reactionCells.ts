import type { CellFixture, InputKind } from '../types';
import { cellFixture } from '../utils/cellFixture';
import { checkpoint } from '../utils/checkpoint';
import { fieldSchema } from '../utils/fieldSchema';
import { observe } from '../utils/observe';
import { openField } from '../utils/openField';
import { screen } from '../utils/screen';

/**
 * Exercise bystander reactions and a source field that rewrites its own reading.
 * @param kind - Input implementation installed on the edited fields.
 * @returns Copy, rewrite and Korean composition fixtures.
 */
export function reactionCells(kind: InputKind): CellFixture[] {
  const copies = (['derived', 'derived-middle', 'inject'] as const).map(
    (reaction) => {
      const isMiddle = reaction === 'derived-middle';
      const isDerived = reaction !== 'inject';
      const initial = isMiddle ? 'acde' : 'a';
      const first = initial + 'b';
      const second = isMiddle ? 'acydeb' : 'abc';
      const basis = isDerived ? 'Derived' : 'Step model';
      return cellFixture(
        kind,
        reaction,
        `Copy T to B through ${isDerived ? 'derived' : 'injectTo'}${isMiddle ? ' while typing in the middle' : ''}`,
        ['/t', '/b'],
        {
          t: fieldSchema(
            kind,
            reaction === 'inject'
              ? {
                  type: 'string',
                  controls: { injectTo: (value) => ({ '../b': value }) },
                }
              : undefined,
          ),
          b: fieldSchema(
            kind,
            isDerived
              ? { type: 'string', controls: { derived: '../t' } }
              : undefined,
          ),
        },
        { t: initial },
        [
          ...openField('/t', initial.length),
          { step: 'type', text: 'b' },
          checkpoint(
            'T keeps the first edit and caret',
            'Input refresh',
            screen('/t', first, first.length),
          ),
          checkpoint('the reaction copies the first edit to B', basis, {
            readings: { '/b': first },
          }),
          checkpoint('B reflects the delivered reading', 'Input refresh', {
            texts: { '/b': first },
            sameElements: { '/b': kind === 'controlled' },
          }),
          observe('full form value after the first copy'),
          ...(isMiddle ? [{ step: 'caret', offset: 2 } as const] : []),
          { step: 'type', text: isMiddle ? 'y' : 'c' },
          checkpoint(
            'T keeps the second edit and caret',
            'Input refresh',
            screen('/t', second, 3),
          ),
          checkpoint('the reaction copies the second edit to B', basis, {
            readings: { '/b': second },
          }),
          checkpoint('B displays the second reading', 'Input refresh', {
            texts: { '/b': second },
          }),
          observe('full form value after the second copy'),
        ],
      );
    },
  );
  const t = fieldSchema(kind, {
    type: 'string',
    controls: {
      injectTo: (value) =>
        typeof value === 'string' ? { '.': value.toUpperCase() } : {},
    },
  });
  const rewrites = (['end', 'middle'] as const).map((position) => {
    const rewritesAtEnd = position === 'end';
    const text = rewritesAtEnd ? 'ABCDEX' : 'ABXCDE';
    return cellFixture(
      kind,
      `inject-self-${position}`,
      `Rewrite T to upper case at the ${position} — caret and next key undecided`,
      ['/t'],
      { t },
      { t: 'ABCDE' },
      [
        ...openField('/t', rewritesAtEnd ? 5 : 2),
        { step: 'type', text: 'x' },
        checkpoint('upper-case reading refreshes T', 'Input refresh', {
          texts: { '/t': text },
          value: { t: text },
          sameElements: { '/t': kind !== 'uncontrolled' },
          ...(kind !== 'uncontrolled'
            ? { focused: '/t', sameAsMarked: true }
            : {}),
        }),
        observe('focus and caret after the rewrite'),
        { step: 'type', text: 'y' },
        kind === 'builtin-controlled' && rewritesAtEnd
          ? checkpoint(
              'the next key lands in the same focused T',
              'Input refresh',
              screen('/t', 'ABCDEXY', 7, { value: { t: 'ABCDEXY' } }),
            )
          : observe('whether the next key lands in T and where'),
      ],
    );
  });
  return [
    ...copies,
    ...rewrites,
    cellFixture(
      kind,
      'ime-inject',
      'Compose Korean with upper-case self-injection — caret undecided',
      ['/t'],
      { t },
      { t: 'ab' },
      [
        ...openField('/t', 2),
        { step: 'compose', text: '한글' },
        { step: 'frame' },
        kind === 'uncontrolled'
          ? observe(
              'Expected AB한글 in the input and form after the first commit',
            )
          : checkpoint(
              'the first commit preserves the focused input',
              'Input refresh',
              {
                texts: { '/t': 'AB한글' },
                value: { t: 'AB한글' },
                sameElements: { '/t': true },
                focused: '/t',
                sameAsMarked: true,
              },
            ),
        observe('focus and caret after the composed rewrite'),
        { step: 'focus', handle: '/t' },
        { step: 'press', key: 'End' },
        { step: 'compose', text: ' 입력' },
        { step: 'frame' },
        kind === 'uncontrolled'
          ? observe(
              'Expected AB한글 입력 in the input and form after the second commit',
            )
          : checkpoint(
              'the second commit preserves the focused input',
              'Input refresh',
              {
                texts: { '/t': 'AB한글 입력' },
                value: { t: 'AB한글 입력' },
                sameElements: { '/t': true },
                focused: '/t',
                sameAsMarked: true,
              },
            ),
        observe('caret after the second Korean commit'),
      ],
    ),
  ];
}
