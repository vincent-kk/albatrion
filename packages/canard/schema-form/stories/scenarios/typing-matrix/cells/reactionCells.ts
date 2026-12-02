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
  const copies = (['derived', 'inject'] as const).map((reaction) =>
    cellFixture(
      kind,
      reaction,
      `Copy T to B through ${reaction === 'derived' ? 'derived' : 'injectTo'}`,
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
          reaction === 'derived'
            ? { type: 'string', controls: { derived: '../t' } }
            : undefined,
        ),
      },
      { t: 'a' },
      [
        ...openField('/t', 1),
        { step: 'type', text: 'b' },
        checkpoint(
          'B receives ab',
          'Input refresh',
          screen('/t', 'ab', 2, {
            texts: { '/b': 'ab' },
            value: { t: 'ab', b: 'ab' },
            sameElements: { '/b': kind === 'controlled' },
          }),
        ),
        { step: 'type', text: 'c' },
        checkpoint(
          'B receives abc while T keeps its caret',
          'Input refresh',
          screen('/t', 'abc', 3, {
            texts: { '/b': 'abc' },
            value: { t: 'abc', b: 'abc' },
          }),
        ),
      ],
    ),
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
          sameElements: { '/t': kind === 'controlled' },
          ...(kind === 'controlled'
            ? { focused: '/t', sameAsMarked: true }
            : {}),
        }),
        observe('focus and caret after the rewrite'),
        { step: 'type', text: 'y' },
        observe('whether the next key lands in T and where'),
      ],
    );
  });
  return [
    ...copies,
    ...rewrites,
    cellFixture(
      kind,
      'ime-inject',
      'Compose Korean with upper-case self-injection — refresh and caret undecided',
      ['/t'],
      { t },
      { t: 'ab' },
      [
        ...openField('/t', 2),
        { step: 'compose', text: '한글' },
        { step: 'frame' },
        observe('first Korean commit, upper-case prefix and focus'),
        { step: 'focus', handle: '/t' },
        { step: 'press', key: 'End' },
        { step: 'compose', text: ' 입력' },
        { step: 'frame' },
        observe('full Korean text, duplicate characters and caret'),
      ],
    ),
  ];
}
