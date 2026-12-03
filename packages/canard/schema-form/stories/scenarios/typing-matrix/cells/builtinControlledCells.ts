import type { CellFixture } from '../types';
import { cellFixture } from '../utils/cellFixture';
import { checkpoint } from '../utils/checkpoint';
import { fieldSchema } from '../utils/fieldSchema';
import { openField } from '../utils/openField';
import { actCells } from './actCells';
import { reactionCells } from './reactionCells';
import { textCells } from './textCells';

/** Scenario IDs that exercise the built-in controlled input contract. */
const scenarios = [
  'plain-end',
  'plain-middle',
  'number',
  'ime-plain',
  'inject-self-end',
  'ime-inject',
  'write-other',
  'reset',
];

/**
 * Reuse the shared editing scenarios and add the native negative number draft.
 * @returns The matrix cells using a built-in controlled input.
 */
export function builtinControlledCells(): CellFixture[] {
  const kind = 'builtin-controlled';
  return [
    ...[...textCells(kind), ...reactionCells(kind), ...actCells(kind)].filter(
      ({ cell }) =>
        scenarios.some((scenario) => cell.id === `${scenario}-${kind}`),
    ),
    cellFixture(
      kind,
      'number-negative',
      'Type a minus sign and a digit in an empty number input',
      ['/t'],
      { t: fieldSchema(kind, { type: 'number' }) },
      {},
      [
        ...openField('/t'),
        { step: 'type', text: '-' },
        checkpoint(
          'the sign alone has no numeric reading',
          'No draft in the engine',
          {
            value: {},
            texts: { '/t': '' },
          },
        ),
        { step: 'type', text: '3' },
        checkpoint(
          'the native draft becomes negative three',
          'No draft in the engine',
          {
            value: { t: -3 },
            texts: { '/t': '-3' },
            focused: '/t',
            sameAsMarked: true,
            sameElements: { '/t': true },
          },
        ),
      ],
    ),
  ];
}
