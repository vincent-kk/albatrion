import type { CellFixture, InputKind } from '../types';
import { cellFixture } from '../utils/cellFixture';
import { checkpoint } from '../utils/checkpoint';
import { fieldSchema } from '../utils/fieldSchema';
import { observe } from '../utils/observe';
import { openField } from '../utils/openField';
import { screen } from '../utils/screen';

/**
 * Exercise fragment selection and type replacement while T is focused.
 * @param kind - Input implementation used by the edited string fields.
 * @returns Conditional, discriminator, anyOf, allOf and type-lifetime fixtures.
 */
export function compositionCells(kind: InputKind): CellFixture[] {
  const t = fieldSchema(kind);
  const fragments = 'What a field is follows the fragments selected now';
  const branchSettings = {
    then: { properties: { thenField: t } },
    else: { properties: { elseField: t } },
  };
  const handles = ['/t', '/thenField', '/elseField'] as const;
  const conditions = (
    [
      {
        id: 'if-end',
        title: 'Enter and leave then while appending',
        initial: 'ab',
        first: 'abx',
        last: 'abxy',
      },
      {
        id: 'if-middle',
        title: 'Enter and leave then while inserting',
        initial: 'abcde',
        first: 'abxcde',
        last: 'abxycde',
      },
    ] as const
  ).map(({ id, title, initial, first, last }) =>
    cellFixture(
      kind,
      id,
      title,
      handles,
      { t },
      { t: initial },
      [
        ...openField('/t', 2),
        { step: 'type', text: 'x' },
        checkpoint(
          'T keeps the first edit and caret',
          'Input refresh',
          screen('/t', first, 3, { value: { t: first } }),
        ),
        checkpoint('selected then defines the shape', fragments, {
          active: { '/thenField': true, '/elseField': false },
        }),
        { step: 'type', text: 'y' },
        checkpoint(
          'T keeps the second edit and caret',
          'Input refresh',
          screen('/t', last, 4, { value: { t: last } }),
        ),
        checkpoint('selected else defines the shape', fragments, {
          active: { '/thenField': false, '/elseField': true },
        }),
        { step: 'press', key: 'Tab' },
        observe('Tab enters the new else input'),
      ],
      {
        if: { properties: { t: { const: first } }, required: ['t'] },
        ...branchSettings,
      },
    ),
  );
  const alternatives = [false, true].flatMap((middle) => {
    const suffix = middle ? '-middle' : '';
    const description = middle ? ' with a middle insertion' : '';
    const initial = middle ? 'acde' : 'a';
    const first = initial + (middle ? 'x' : 'b');
    const next = middle ? 'acydex' : 'abc';
    const insertion = middle ? [{ step: 'caret', offset: 2 } as const] : [];
    const firstOffset = first.length;
    const allOfInitial = middle ? initial : 'ab';
    const allOfEntry = allOfInitial + 'x';
    const allOfExit = middle ? next : 'abxy';
    return [
      cellFixture(
        kind,
        'oneof-tag' + suffix,
        'Type a discriminator tag across two oneOf branches' + description,
        ['/t', '/a', '/b'],
        { t },
        { t: initial },
        [
          ...openField('/t', initial.length),
          { step: 'type', text: middle ? 'x' : 'b' },
          checkpoint(
            'T keeps the first tag edit and caret',
            'Input refresh',
            screen('/t', first, firstOffset, { value: { t: first } }),
          ),
          checkpoint('tag selects the matching branch', fragments, {
            active: { '/a': middle, '/b': !middle },
          }),
          ...(middle
            ? [...insertion, { step: 'type', text: 'y' } as const]
            : [{ step: 'press', key: 'Backspace' } as const]),
          checkpoint(
            'T keeps the second tag edit and caret',
            'Input refresh',
            screen('/t', middle ? next : initial, middle ? 3 : 1, {
              value: { t: middle ? next : initial },
            }),
          ),
          checkpoint('tag selects the other branch', fragments, {
            active: { '/a': !middle, '/b': middle },
          }),
        ],
        {
          controls: { discriminator: 't' },
          required: ['t'],
          oneOf: [
            {
              properties: { t: { const: middle ? first : initial }, a: t },
              required: ['t', 'a'],
            },
            {
              properties: { t: { const: middle ? next : first }, b: t },
              required: ['t', 'b'],
            },
          ],
        },
      ),
      cellFixture(
        kind,
        'anyof' + suffix,
        'Activate two anyOf members and leave them' + description,
        ['/t', '/a', '/b'],
        { t },
        { t: initial },
        [
          ...openField('/t', initial.length),
          { step: 'type', text: middle ? 'x' : 'b' },
          checkpoint(
            'T keeps the first edit and caret',
            'Input refresh',
            screen('/t', first, firstOffset, { value: { t: first } }),
          ),
          checkpoint('both fragments are active', fragments, {
            active: { '/a': true, '/b': true },
          }),
          ...insertion,
          { step: 'type', text: middle ? 'y' : 'c' },
          checkpoint(
            'T keeps the second edit and caret',
            'Input refresh',
            screen('/t', next, 3, { value: { t: next } }),
          ),
          checkpoint('only the second fragment stays active', fragments, {
            active: { '/a': false, '/b': true },
          }),
          { step: 'type', text: middle ? 'z' : 'd' },
          checkpoint(
            'T keeps the third edit and caret',
            'Input refresh',
            screen('/t', middle ? 'acyzdex' : 'abcd', 4, {
              value: { t: middle ? 'acyzdex' : 'abcd' },
            }),
          ),
          checkpoint('neither fragment stays active', fragments, {
            active: { '/a': false, '/b': false },
          }),
        ],
        {
          anyOf: [
            {
              controls: { active: `./t === "${first}"` },
              properties: { a: t },
            },
            {
              controls: { active: `./t === "${first}" || ./t === "${next}"` },
              properties: { b: t },
            },
          ],
        },
      ),
      cellFixture(
        kind,
        'allof-self' + suffix,
        'Apply and remove a setting on the live typed field' + description,
        ['/t'],
        { t },
        { t: allOfInitial },
        [
          ...openField('/t', allOfInitial.length),
          { step: 'type', text: 'x' },
          checkpoint(
            'T keeps the first edit and caret',
            'Input refresh',
            screen('/t', allOfEntry, allOfEntry.length, {
              value: { t: allOfEntry },
            }),
          ),
          checkpoint(
            'selected allOf contributes its constraint',
            'Declaration order',
            { minLengths: { '/t': 2 } },
          ),
          checkpoint(
            'same-type settings keep the T node',
            'A change of node type is a new field',
            { sameNodes: { '/t': true } },
          ),
          ...insertion,
          { step: 'type', text: 'y' },
          checkpoint(
            'T keeps the second edit and caret',
            'Input refresh',
            screen('/t', allOfExit, middle ? 3 : 4, {
              value: { t: allOfExit },
            }),
          ),
          checkpoint(
            'unselected allOf contributes no constraint',
            'Declaration order',
            { minLengths: { '/t': null } },
          ),
          checkpoint(
            'leaving allOf keeps the T node',
            'A change of node type is a new field',
            { sameNodes: { '/t': true } },
          ),
        ],
        {
          allOf: [
            {
              controls: { active: `./t === "${allOfEntry}"` },
              properties: { t: { type: 'string', minLength: 2 } },
            },
          ],
        },
      ),
    ];
  });
  return [
    ...conditions,
    ...alternatives,
    cellFixture(
      kind,
      'bystander-type',
      'Replace a bystander when its node kind changes',
      ['/t', '/b'],
      { t },
      { t: 'a', b: 'old string' },
      [
        ...openField('/t', 1),
        { step: 'type', text: 'b' },
        checkpoint(
          'T keeps its edit and caret as B changes to number',
          'Input refresh',
          screen('/t', 'ab', 2),
        ),
        checkpoint(
          'number B is new and uses its default',
          'A change of node type is a new field',
          {
            sameNodes: { '/b': false },
            sameElements: { '/b': false },
            sources: { '/b': 7 },
            readings: { '/b': 7 },
          },
        ),
        checkpoint('new B displays the numeric default', 'Input refresh', {
          texts: { '/b': '7' },
        }),
        observe('full form value with the numeric B'),
        { step: 'press', key: 'Backspace' },
        checkpoint(
          'T keeps its edit and caret as B changes to string',
          'Input refresh',
          screen('/t', 'a', 1),
        ),
        checkpoint(
          'old string is gone when its branch returns',
          'A change of node type is a new field',
          {
            sameNodes: { '/b': false },
            sameElements: { '/b': false },
            sources: { '/b': 'fresh' },
            readings: { '/b': 'fresh' },
          },
        ),
        checkpoint('new B displays the string default', 'Input refresh', {
          texts: { '/b': 'fresh' },
        }),
        observe('full form value with the new string B'),
      ],
      {
        controls: { discriminator: 't' },
        required: ['t'],
        oneOf: [
          {
            properties: {
              t: { const: 'a' },
              b: fieldSchema(kind, { type: 'string', default: 'fresh' }),
            },
            required: ['t'],
          },
          {
            properties: {
              t: { const: 'ab' },
              b: fieldSchema(kind, { type: 'number', default: 7 }),
            },
            required: ['t'],
          },
        ],
      },
    ),
    cellFixture(
      kind,
      'ime-if',
      'Cross the if branch using Korean composition',
      handles,
      { t },
      {},
      [
        ...openField('/t', 0),
        { step: 'compose', text: '한글' },
        { step: 'frame' },
        checkpoint(
          'first commit arrives once with its caret',
          'Input refresh',
          screen('/t', '한글', 2, { value: { t: '한글' } }),
        ),
        checkpoint('first commit selects then', fragments, {
          active: { '/thenField': true, '/elseField': false },
        }),
        { step: 'compose', text: ' 입력' },
        { step: 'frame' },
        checkpoint(
          'second commit arrives once with its caret',
          'Input refresh',
          screen('/t', '한글 입력', 5, { value: { t: '한글 입력' } }),
        ),
        checkpoint('second commit selects else', fragments, {
          active: { '/thenField': false, '/elseField': true },
        }),
      ],
      {
        if: { properties: { t: { const: '한글' } }, required: ['t'] },
        ...branchSettings,
      },
    ),
  ];
}
