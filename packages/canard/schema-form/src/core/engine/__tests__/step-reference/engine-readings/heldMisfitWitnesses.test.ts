import { expect, it } from 'vitest';

import { getValue } from '@winglet/json/pointer';

import { startSceneRun } from '@/schema-form/core/__tests__/boundary-scenes/fixtures/utils/startSceneRun';
import type { FieldNode } from '@/schema-form/core/surface';
import {
  FormErrorCode,
  FormWarningCode,
  SchemaFormError,
} from '@/schema-form/errors';

import { conflictSourceForms } from '../../fixtures/conflictSourceForms';
import { unionReplacementForm } from '../../fixtures/unionReplacementForm';
import type { Schema, Write } from '../types';

/** The engine's public readings and source replacements at a misfit address. */
interface Witness {
  name: string;
  schema: Schema;
  data: unknown;
  operations: readonly Write[];
  path: string;
  source: unknown;
  value: unknown;
  /** The first selected object kind can still read the held object. */
  isReadableConflict?: boolean;
  warningCount: number;
  replacement: unknown;
  replacementSource: unknown;
}

const witnesses: readonly Witness[] = [
  ...conflictSourceForms.map((form) => {
    const isObjectFirst = form.name.endsWith('object first');
    // An array item its kind cannot read is vacant; a named field shows its empty container.
    const unreadValue = form.name.startsWith('item') ? undefined : [];
    return {
      ...form,
      // Nothing below a value whose place has another type belongs to a field.
      source: isObjectFirst ? {} : { x: 1 },
      value: isObjectFirst ? { x: 1 } : unreadValue,
      isReadableConflict: isObjectFirst,
      warningCount: isObjectFirst ? 0 : 1,
      replacement: [3],
      replacementSource: [3],
    };
  }),
  {
    name: 'array holding an object',
    schema: {
      type: 'object',
      properties: {
        p: {
          type: 'array',
          prefixItems: [{ type: 'number' }],
          options: { omitEmpty: false },
        },
      },
    },
    data: { p: { 0: 4 } },
    operations: [],
    path: '/p',
    source: { 0: 4 },
    value: [],
    warningCount: 1,
    replacement: [3],
    replacementSource: [3],
  },
  {
    name: 'object holding an array',
    schema: {
      type: 'object',
      properties: {
        p: { type: 'object', properties: { x: { type: 'number' } } },
      },
    },
    data: { p: [1, 2] },
    operations: [],
    path: '/p',
    source: [1, 2],
    value: undefined,
    warningCount: 1,
    replacement: { x: 3 },
    replacementSource: {},
  },
  {
    name: 'union narrowed to array',
    schema: {
      type: 'object',
      properties: {
        narrow: { type: 'boolean' },
        p: {
          type: ['object', 'array'],
          properties: { x: { type: 'number' } },
          items: { type: 'number' },
        },
      },
      allOf: [
        {
          controls: { active: './narrow === true' },
          properties: { p: { type: 'array' } },
        },
      ],
    },
    data: { narrow: false, p: { x: '2' } },
    operations: [{ path: '/narrow', value: true }],
    path: '/p',
    source: {},
    value: [],
    warningCount: 1,
    replacement: [3],
    replacementSource: [3],
  },
];

/**
 * Apply a public write and continue observing a committed type conflict.
 * @param node - Live record targeted by the caller.
 * @param value - Proposed replacement at the address.
 */
function write(node: FieldNode, value: unknown): void {
  try {
    node.setValue(value);
  } catch (error) {
    if (
      !(error instanceof SchemaFormError) ||
      error.code !== FormErrorCode.SharedNodeConflict
    )
      throw error;
  }
}

it.each(witnesses)(
  'preserves published misfit and addressed writes for $name',
  (form) => {
    for (const equal of [true, false]) {
      const { root, reports, thrownErrors } = startSceneRun(
        { schema: form.schema },
        form.data,
      );
      expect(
        thrownErrors.every(
          (error) => error === 'load SCHEMA_FORM_ERROR.SHARED_NODE_CONFLICT',
        ),
      ).toBe(true);
      for (const { path, value } of form.operations) {
        const target = root.find(path);
        if (!target) throw Error('Missing write target ' + path);
        write(target, value);
      }
      const node = root.find(form.path);
      if (!node) throw Error('Missing observed address ' + form.path);
      expect([node.source, node.isMisfit, node.value]).toStrictEqual([
        form.source,
        !form.isReadableConflict,
        form.value,
      ]);
      const warnings = reports.filter(
        ({ code }) => code === FormWarningCode.Misfit,
      );
      expect(warnings.map(({ path }) => path)).toStrictEqual(
        Array(form.warningCount).fill(form.path),
      );

      const proposed = equal
        ? getValue(root.outputValue, form.path)
        : form.replacement;
      write(node, proposed);
      const updated = root.find(form.path);
      if (!updated) throw Error('Missing written address ' + form.path);
      expect([updated.source, updated.isMisfit]).toStrictEqual([
        equal
          ? form.isReadableConflict
            ? form.source
            : proposed
          : form.replacementSource,
        Boolean(form.isReadableConflict && !equal),
      ]);
    }
  },
);

it.each([
  {
    title: 'writes back the published value over a rejected replacement array',
    returnsToArray: false,
  },
  {
    title: 'lists the kept object child when the array reading returns',
    returnsToArray: true,
  },
])('$title', ({ returnsToArray }) => {
  const { schema, data } = unionReplacementForm;
  const { root, reports, thrownErrors } = startSceneRun({ schema }, data);
  expect(thrownErrors).toEqual([]);
  const field = root.find('/p');
  const mode = root.find('/mode');
  if (!field || !mode) throw Error('Missing union or its selection field');

  field.setValue([3]);
  mode.setValue('o');
  expect([field.source, field.isMisfit, field.value]).toStrictEqual([
    [3],
    true,
    { x: 2 },
  ]);
  expect(
    reports
      .filter(({ code }) => code === FormWarningCode.Misfit)
      .map(({ path }) => path),
  ).toStrictEqual(['/p', '/p']);

  const keptItems = [{ path: '/p/0', value: 3 }];
  expect(field.inactiveValues).toStrictEqual(keptItems);
  expect(root.inactiveValues).toStrictEqual(keptItems);

  if (returnsToArray) {
    mode.setValue('a');
    expect([field.source, field.isMisfit, field.value]).toStrictEqual([
      [3],
      false,
      [3],
    ]);
    const keptChildren = [{ path: '/p/x', value: '2' }];
    expect(field.inactiveValues).toStrictEqual(keptChildren);
    expect(root.inactiveValues).toStrictEqual(keptChildren);
    return;
  }

  field.setValue(field.value);
  expect([field.source, field.isMisfit, field.value]).toStrictEqual([
    {},
    false,
    { x: 2 },
  ]);
});
