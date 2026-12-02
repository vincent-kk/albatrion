import type { CellFixture, InputKind } from '../types';
import { cellFixture } from '../utils/cellFixture';
import { checkpoint } from '../utils/checkpoint';
import { fieldSchema } from '../utils/fieldSchema';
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
        checkpoint(
          'draft preserves outer spaces',
          'Input refresh',
          screen('/t', ' hi ', 4, {
            sources: { '/t': ' hi ' },
            touched: { '/t': false },
          }),
        ),
        { step: 'press', key: 'Tab' },
        { step: 'frame' },
        checkpoint('trim commits without taking focus back from B', blur, {
          focused: '/b',
          texts: { '/t': 'hi' },
          sources: { '/t': 'hi' },
          value: { t: 'hi' },
          touched: { '/t': true, '/b': false },
        }),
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
        { step: 'press', key: 'Tab' },
        { step: 'press', key: 'Tab' },
        checkpoint('both blurs are pending before the frame', blur, {
          focused: '/c',
          touched: { '/t': false, '/b': false },
        }),
        { step: 'frame' },
        checkpoint('both blurs complete in the frame', blur, {
          focused: '/c',
          touched: { '/t': true, '/b': true, '/c': false },
        }),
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
        { step: 'press', key: 'Tab' },
        checkpoint('T blurred with its Touched update still pending', blur, {
          focused: '/b',
          touched: { '/t': false },
        }),
        { step: 'act', name: 'reset' },
        { step: 'frame' },
        checkpoint('old blur cannot touch the reset field', blur, {
          touched: { '/t': false, '/b': false },
          value: { t: 'a' },
        }),
      ],
    ),
  ];
}
