import type { CellFixture, InputKind } from '../types';
import { cellFixture } from '../utils/cellFixture';
import { checkpoint } from '../utils/checkpoint';
import { fieldSchema } from '../utils/fieldSchema';
import { observe } from '../utils/observe';
import { openField } from '../utils/openField';
import { screen } from '../utils/screen';

/**
 * Drive the bridge's deferred blur behavior with actual Tab events.
 * @param kind - Input implementation used for the blurred fields.
 * @returns Trim, consecutive blur and reset-before-frame fixtures.
 */
export function blurCells(kind: InputKind): CellFixture[] {
  const b = fieldSchema(kind);
  const t = fieldSchema(kind, { type: 'string', options: { trim: true } });
  const blur = 'FieldInputBridge DETAIL — GOAL-061 / WRITE-083';
  return [
    cellFixture(
      kind,
      'trim-blur',
      'Trim and mark Touched after a real Tab',
      ['/t', '/b'],
      { t, b },
      {},
      [
        ...openField('/t', 0),
        { step: 'type', text: ' hi ' },
        checkpoint('draft preserves outer spaces', blur, {
          sources: { '/t': ' hi ' },
          touched: { '/t': false },
        }),
        checkpoint(
          'the matching reading preserves the draft and caret',
          'Input refresh',
          screen('/t', ' hi ', 4),
        ),
        { step: 'press', key: 'Tab' },
        { step: 'frame' },
        checkpoint('trim commits and T becomes touched', blur, {
          texts: { '/t': 'hi' },
          sources: { '/t': 'hi' },
          value: { t: 'hi' },
          touched: { '/t': true, '/b': false },
        }),
        observe('the focus destination after Tab and trim'),
      ],
    ),
    cellFixture(
      kind,
      'two-blurs',
      'Touch both fields blurred within a frame',
      ['/t', '/b', '/c'],
      { t: b, b, c: b },
      {},
      [
        ...openField('/t', 0),
        { step: 'frame' },
        { step: 'holdFrames' },
        { step: 'press', key: 'Tab' },
        { step: 'press', key: 'Tab' },
        checkpoint('both blurs are pending before the frame', blur, {
          touched: { '/t': false, '/b': false },
        }),
        { step: 'releaseFrames' },
        checkpoint('both blurs complete in the frame', blur, {
          touched: { '/t': true, '/b': true, '/c': false },
        }),
        observe('focus destination after the two Tab presses'),
      ],
    ),
    cellFixture(
      kind,
      'blur-reset',
      'Reset before the deferred Touched frame',
      ['/t', '/b'],
      { t: b, b },
      { t: 'a' },
      [
        ...openField('/t', 1),
        { step: 'type', text: 'b' },
        { step: 'frame' },
        { step: 'holdFrames' },
        { step: 'press', key: 'Tab' },
        checkpoint('T blurred with its Touched update still pending', blur, {
          touched: { '/t': false },
        }),
        observe('focus destination before reset'),
        { step: 'act', name: 'reset' },
        { step: 'releaseFrames' },
        checkpoint('old blur cannot touch the reset field', blur, {
          touched: { '/t': false, '/b': false },
        }),
        checkpoint('reset restores the original value', 'Reset', {
          value: { t: 'a' },
        }),
      ],
    ),
  ];
}
