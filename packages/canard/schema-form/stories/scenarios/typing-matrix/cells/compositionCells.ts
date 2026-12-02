import type { JSONSchema } from '../../../../src';
import type { CellFixture, InputKind } from '../types';
import { cellFixture } from '../utils/cellFixture';
import { checkpoint } from '../utils/checkpoint';
import { fieldSchema } from '../utils/fieldSchema';
import { openField } from '../utils/openField';
import { screen } from '../utils/screen';

/**
 * Exercise gated field shape and settings while the predicate source is focused.
 * @param kind - Input implementation used by every string field.
 * @returns Conditional, discriminator, anyOf, allOf and type-lifetime fixtures.
 */
export function compositionCells(kind: InputKind): CellFixture[] {
  const t = fieldSchema(kind);
  const branchSettings = {
    then: { properties: { thenField: t } },
    else: { properties: { elseField: t } },
  };
  const conditionalHandles = ['/t', '/thenField', '/elseField'] as const;
  return [
    cellFixture(
      kind,
      'if-end',
      'Enter and leave then while appending',
      conditionalHandles,
      { t },
      { t: 'ab' },
      [
        ...openField('/t', 2),
        { step: 'type', text: 'x' },
        checkpoint(
          'then enters at abx',
          'Delivery',
          screen('/t', 'abx', 3, {
            active: { '/thenField': true, '/elseField': false },
            value: { t: 'abx' },
          }),
        ),
        { step: 'type', text: 'y' },
        checkpoint(
          'else returns at abxy',
          'Delivery',
          screen('/t', 'abxy', 4, {
            active: { '/thenField': false, '/elseField': true },
            value: { t: 'abxy' },
          }),
        ),
        { step: 'press', key: 'Tab' },
        checkpoint('Tab enters the new else input', 'Delivery', {
          focused: '/elseField',
        }),
      ],
      {
        if: { properties: { t: { const: 'abx' } }, required: ['t'] },
        ...branchSettings,
      },
    ),
    cellFixture(
      kind,
      'if-middle',
      'Enter and leave then while inserting',
      conditionalHandles,
      { t },
      { t: 'abcde' },
      [
        ...openField('/t', 2),
        { step: 'type', text: 'x' },
        checkpoint(
          'then enters at abxcde',
          'Delivery',
          screen('/t', 'abxcde', 3, {
            active: { '/thenField': true, '/elseField': false },
            value: { t: 'abxcde' },
          }),
        ),
        { step: 'type', text: 'y' },
        checkpoint(
          'else returns at abxycde',
          'Delivery',
          screen('/t', 'abxycde', 4, {
            active: { '/thenField': false, '/elseField': true },
            value: { t: 'abxycde' },
          }),
        ),
        { step: 'press', key: 'Tab' },
        checkpoint('Tab enters the new else input', 'Delivery', {
          focused: '/elseField',
        }),
      ],
      {
        if: { properties: { t: { const: 'abxcde' } }, required: ['t'] },
        ...branchSettings,
      },
    ),
    cellFixture(
      kind,
      'oneof-tag',
      'Type a discriminator tag across two oneOf branches',
      ['/t', '/a', '/b'],
      { t },
      { t: 'a' },
      [
        ...openField('/t', 1),
        { step: 'type', text: 'b' },
        checkpoint(
          'tag ab selects the second branch',
          'Delivery',
          screen('/t', 'ab', 2, {
            active: { '/a': false, '/b': true },
            value: { t: 'ab' },
          }),
        ),
        { step: 'press', key: 'Backspace' },
        checkpoint(
          'tag a selects the first branch again',
          'Delivery',
          screen('/t', 'a', 1, {
            active: { '/a': true, '/b': false },
            value: { t: 'a' },
          }),
        ),
      ],
      {
        controls: { discriminator: 't' },
        required: ['t'],
        oneOf: [
          { properties: { t: { const: 'a' }, a: t }, required: ['t', 'a'] },
          { properties: { t: { const: 'ab' }, b: t }, required: ['t', 'b'] },
        ],
      },
    ),
    cellFixture(
      kind,
      'anyof',
      'Activate two anyOf members and leave them',
      ['/t', '/a', '/b'],
      { t },
      { t: 'a' },
      [
        ...openField('/t', 1),
        { step: 'type', text: 'b' },
        checkpoint(
          'both fragments are active',
          'Delivery',
          screen('/t', 'ab', 2, { active: { '/a': true, '/b': true } }),
        ),
        { step: 'type', text: 'c' },
        checkpoint(
          'only the second fragment stays active',
          'Delivery',
          screen('/t', 'abc', 3, {
            active: { '/a': false, '/b': true },
            value: { t: 'abc' },
          }),
        ),
        { step: 'type', text: 'd' },
        checkpoint(
          'neither fragment stays active',
          'Delivery',
          screen('/t', 'abcd', 4, {
            active: { '/a': false, '/b': false },
            value: { t: 'abcd' },
          }),
        ),
      ],
      {
        anyOf: [
          { controls: { active: './t === "ab"' }, properties: { a: t } },
          {
            controls: { active: './t === "ab" || ./t === "abc"' },
            properties: { b: t },
          },
        ],
      },
    ),
    cellFixture(
      kind,
      'allof-self',
      'Apply and remove a setting on the live typed field',
      ['/t'],
      { t },
      { t: 'ab' },
      [
        ...openField('/t', 2),
        { step: 'type', text: 'x' },
        checkpoint(
          'allOf applies a setting without replacing T',
          'A change of node type is a new field',
          screen('/t', 'abx', 3, {
            sameNodes: { '/t': true },
            value: { t: 'abx' },
            minLengths: { '/t': 2 },
          }),
        ),
        { step: 'type', text: 'y' },
        checkpoint(
          'leaving allOf keeps the same T',
          'A change of node type is a new field',
          screen('/t', 'abxy', 4, {
            sameNodes: { '/t': true },
            value: { t: 'abxy' },
            minLengths: { '/t': null },
          }),
        ),
      ],
      {
        allOf: [
          {
            controls: { active: './t === "abx"' },
            properties: {
              t: {
                type: 'string',
                minLength: 2,
              },
            },
          },
        ],
      },
    ),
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
          'number B is new and uses its default',
          'A change of node type is a new field',
          screen('/t', 'ab', 2, {
            sameNodes: { '/b': false },
            sameElements: { '/b': false },
            sources: { '/b': 7 },
            texts: { '/b': '7' },
            value: { t: 'ab', b: 7 },
          }),
        ),
        { step: 'press', key: 'Backspace' },
        checkpoint(
          'old string is gone when its branch returns',
          'A change of node type is a new field',
          screen('/t', 'a', 1, {
            sameNodes: { '/b': false },
            sameElements: { '/b': false },
            sources: { '/b': 'fresh' },
            texts: { '/b': 'fresh' },
            value: { t: 'a', b: 'fresh' },
          }),
        ),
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
      conditionalHandles,
      { t },
      {},
      [
        ...openField('/t', 0),
        { step: 'compose', text: '한글' },
        { step: 'frame' },
        checkpoint(
          'first commit enters then',
          'Delivery',
          screen('/t', '한글', 2, {
            active: { '/thenField': true, '/elseField': false },
            value: { t: '한글' },
          }),
        ),
        { step: 'compose', text: ' 입력' },
        { step: 'frame' },
        checkpoint(
          'second commit leaves then without doubling text',
          'Delivery',
          screen('/t', '한글 입력', 5, {
            active: { '/thenField': false, '/elseField': true },
            value: { t: '한글 입력' },
          }),
        ),
      ],
      {
        if: { properties: { t: { const: '한글' } }, required: ['t'] },
        ...branchSettings,
      } satisfies Partial<JSONSchema>,
    ),
  ];
}
