import type { CellFixture, InputKind } from '../types';
import { cellFixture } from '../utils/cellFixture';
import { checkpoint } from '../utils/checkpoint';
import { fieldSchema } from '../utils/fieldSchema';
import { observe } from '../utils/observe';
import { openField } from '../utils/openField';
import { screen } from '../utils/screen';

/**
 * Toggle each bystander control and observe self-locking and departure.
 * @param kind - Input implementation used for both T and B.
 * @returns Fixtures in which keyboard input is the only cause of a control change.
 */
export function controlCells(kind: InputKind): CellFixture[] {
  const b = fieldSchema(kind);
  const t = fieldSchema(kind);
  const bystanders = (
    ['active', 'visible', 'readOnly', 'disabled'] as const
  ).map((control) => {
    const isAvailability = control === 'active' || control === 'visible';
    const target = fieldSchema(kind, {
      type: 'string',
      controls: {
        [control]: isAvailability ? '../t !== "ab"' : '../t === "ab"',
      },
    });
    return cellFixture(
      kind,
      `bystander-${control.toLowerCase()}`,
      `Toggle ${control} on B while typing T`,
      ['/t', '/b'],
      { t, b: target },
      { t: 'a', b: 'bystander' },
      [
        ...openField('/t', 1),
        { step: 'type', text: 'b' },
        checkpoint(
          `B ${control} changes`,
          control === 'active' ? 'Departure' : 'Delivery',
          screen('/t', 'ab', 2, {
            [control]: { '/b': !isAvailability },
            sameElements: { '/b': control !== 'active' },
          }),
        ),
        { step: 'type', text: 'c' },
        checkpoint(
          `B ${control} flips back`,
          control === 'active' ? 'Departure' : 'Delivery',
          screen('/t', 'abc', 3, {
            [control]: { '/b': isAvailability },
            sameElements: { '/b': control !== 'active' },
            sameNodes: { '/b': control !== 'active' },
            texts: { '/b': 'bystander' },
            value: { t: 'abc', b: 'bystander' },
          }),
        ),
      ],
    );
  });
  const selfLocks = (['readOnly', 'disabled'] as const).map((control) =>
    cellFixture(
      kind,
      `self-${control.toLowerCase()}`,
      `Set ${control} on T — focus, caret and next key undecided`,
      ['/t', '/b'],
      {
        t: fieldSchema(kind, {
          type: 'string',
          controls: { [control]: '../t === "ab"' },
        }),
        b,
      },
      { t: 'a' },
      [
        ...openField('/t', 1),
        { step: 'type', text: 'b' },
        observe(`focus and caret when T becomes ${control}`),
        { step: 'type', text: 'c' },
        observe('whether c reaches T'),
      ],
    ),
  );
  return [
    ...bystanders,
    ...selfLocks,
    cellFixture(
      kind,
      'self-active',
      'T departs while typing — destination of focus undecided',
      ['/t', '/b'],
      {
        t: fieldSchema(kind, {
          type: 'string',
          controls: {
            active: '../b === "open"',
            injectTo: (value) => (value === 'ab' ? { '../b': 'closed' } : {}),
          },
        }),
        b,
      },
      { t: 'a', b: 'open' },
      [
        ...openField('/t', 1),
        { step: 'type', text: 'b' },
        checkpoint('T departs without a console error', 'Departure', {
          active: { '/t': false },
          texts: { '/t': null },
          errors: [],
        }),
        observe('where focus goes when T departs'),
      ],
    ),
  ];
}
