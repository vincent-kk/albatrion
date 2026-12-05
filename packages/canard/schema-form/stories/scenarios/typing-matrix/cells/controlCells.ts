import type { CellFixture, InputKind, Step } from '../types';
import { cellFixture } from '../utils/cellFixture';
import { checkpoint } from '../utils/checkpoint';
import { fieldSchema } from '../utils/fieldSchema';
import { observe } from '../utils/observe';
import { openField } from '../utils/openField';
import { screen } from '../utils/screen';

/**
 * Toggle each bystander control and observe what happens when T changes its own controls.
 * @param kind - Input implementation used for both T and B.
 * @returns Fixtures in which real keyboard input causes each control change.
 */
export function controlCells(kind: InputKind): CellFixture[] {
  const b = fieldSchema(kind);
  const t = fieldSchema(kind);
  const bystanders = (
    [
      { control: 'active', middle: false },
      { control: 'active', middle: true },
      { control: 'visible', middle: false },
      { control: 'visible', middle: true },
      { control: 'readOnly', middle: false },
      { control: 'disabled', middle: false },
    ] as const
  ).map(({ control, middle }) => {
    const availability = control === 'active' || control === 'visible';
    const trigger = middle ? 'cydex' : 'ab';
    const final = middle ? 'cyzdex' : 'abc';
    const target = fieldSchema(kind, {
      type: 'string',
      controls: {
        [control]: `../t ${availability ? '!==' : '==='} "${trigger}"`,
      },
    });
    const changed: Step[] = [];
    const restored: Step[] = [];
    switch (control) {
      case 'active':
        changed.push(
          checkpoint('B departs', 'Departure', { active: { '/b': false } }),
          observe('B element presence after departure'),
        );
        restored.push(
          checkpoint(
            'B returns with its retained value',
            'Kept values at an inactive address',
            {
              active: { '/b': true },
              texts: { '/b': 'bystander' },
              readings: { '/b': 'bystander' },
              value: { t: final, b: 'bystander' },
            },
          ),
          checkpoint('B returns in a new lifetime', 'Departure', {
            sameNodes: { '/b': false },
            sameElements: { '/b': false },
          }),
        );
        break;
      case 'visible':
        changed.push(
          checkpoint('B is hidden', 'Visible and active', {
            visible: { '/b': false },
            sameElements: { '/b': false },
            texts: { '/b': null },
          }),
        );
        restored.push(
          checkpoint(
            'B is drawn again from the same live node',
            'Visible and active',
            {
              visible: { '/b': true },
              sameElements: { '/b': false },
              sameNodes: { '/b': true },
              texts: { '/b': 'bystander' },
              readings: { '/b': 'bystander' },
              value: { t: final, b: 'bystander' },
            },
          ),
        );
        break;
      default:
        changed.push(
          checkpoint(`B ${control} changes`, 'Delivery', {
            [control]: { '/b': true },
            sameElements: { '/b': true },
          }),
        );
        restored.push(
          checkpoint(`B ${control} flips back`, 'Delivery', {
            [control]: { '/b': false },
            sameElements: { '/b': true },
          }),
          observe(
            'B node identity, text and form value after its lock changes',
          ),
        );
    }
    return cellFixture(
      kind,
      `bystander-${control.toLowerCase()}${middle ? '-middle' : ''}`,
      `Toggle ${control} on B while typing T${middle ? ' in the middle' : ''}`,
      ['/t', '/b'],
      { t, b: target },
      { t: middle ? 'cde' : 'a', b: 'bystander' },
      [
        ...openField('/t', middle ? 3 : 1),
        ...(middle
          ? [
              { step: 'type', text: 'x' } as const,
              checkpoint(
                'T keeps the initial burst and caret',
                'Input refresh',
                screen('/t', 'cdex', 4),
              ),
              { step: 'caret', offset: 1 } as const,
            ]
          : []),
        { step: 'type', text: middle ? 'y' : 'b' },
        checkpoint(
          'T keeps its edit and caret as B changes',
          'Input refresh',
          screen('/t', trigger, 2),
        ),
        ...changed,
        { step: 'type', text: middle ? 'z' : 'c' },
        checkpoint(
          'T keeps its edit and caret as B returns',
          'Input refresh',
          screen('/t', final, 3),
        ),
        ...restored,
      ],
    );
  });
  const selfLocks = (
    [
      { control: 'readOnly', middle: false },
      { control: 'readOnly', middle: true },
      { control: 'disabled', middle: false },
    ] as const
  ).map(({ control, middle }) => {
    const trigger = middle ? 'cydex' : 'ab';
    return cellFixture(
      kind,
      `self-${control.toLowerCase()}${middle ? '-middle' : ''}`,
      `Set ${control} on T${middle ? ' while inserting text' : ''} — caret and next key after the lock`,
      ['/t', '/b'],
      {
        t: fieldSchema(kind, {
          type: 'string',
          controls: { [control]: `../t === "${trigger}"` },
        }),
        b,
      },
      { t: middle ? 'cde' : 'a' },
      [
        ...openField('/t', middle ? 3 : 1),
        ...(middle
          ? [
              { step: 'type', text: 'x' } as const,
              checkpoint(
                'T keeps the initial burst and caret',
                'Input refresh',
                screen('/t', 'cdex', 4),
              ),
              { step: 'caret', offset: 1 } as const,
            ]
          : []),
        { step: 'type', text: middle ? 'y' : 'b' },
        checkpoint(
          `T keeps its input when ${control} is delivered`,
          'Delivery',
          {
            sameElements: { '/t': true },
            ...(control === 'readOnly'
              ? { focused: '/t', sameAsMarked: true }
              : {}),
          },
        ),
        ...(middle
          ? [
              checkpoint(
                'the middle edit keeps its reading and caret when T locks',
                'Input refresh',
                screen('/t', trigger, 2),
              ),
            ]
          : []),
        observe(`focus and caret when T becomes ${control}`),
        { step: 'type', text: middle ? 'z' : 'c' },
        observe('text, value and caret after a key while locked'),
      ],
    );
  });
  const selfAvailability = (['active', 'visible'] as const).map((control) => {
    const hides = control === 'visible';
    return cellFixture(
      kind,
      `self-${control}`,
      hides
        ? 'T is hidden while typing — destination of focus undecided'
        : 'T departs while typing — destination of focus undecided',
      ['/t', '/b'],
      {
        t: fieldSchema(kind, {
          type: 'string',
          controls: {
            [control]: '../b === "open"',
            injectTo: (value) => (value === 'ab' ? { '../b': 'closed' } : {}),
          },
        }),
        b,
      },
      { t: 'a', b: 'open' },
      [
        ...openField('/t', 1),
        { step: 'type', text: 'b' },
        hides
          ? checkpoint('T is hidden', 'Visible and active', {
              visible: { '/t': false },
              texts: { '/t': null },
            })
          : checkpoint('T departs', 'Departure', { active: { '/t': false } }),
        observe(
          hides
            ? 'where focus goes when T is hidden'
            : 'T element presence, console errors and where focus goes when T departs',
        ),
      ],
    );
  });
  return [...bystanders, ...selfLocks, ...selfAvailability];
}
