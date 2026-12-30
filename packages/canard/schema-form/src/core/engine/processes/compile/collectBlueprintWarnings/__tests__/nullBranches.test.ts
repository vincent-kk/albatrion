import { expect, it } from 'vitest';

import {
  type FieldNode,
  buildFieldNodeTree,
  mountFieldNode,
} from '@/schema-form/core/surface';
import { FormWarningCode } from '@/schema-form/errors';

import { blueprint } from '../..';

const number = { type: 'number' };
/** Open `p`, an object or null whose null branch states more, and list the warnings and the output while `on` is 0 and 1. */
const open = (branch: object, $defs: object = {}, objectBranch: object = {}) => {
  const codes: string[] = [];
  const root = buildFieldNodeTree({
    jsonSchema: {
      type: 'object',
      $defs,
      properties: {
        on: number,
        p: {
          type: ['object', 'null'],
          oneOf: [
            { type: 'object', properties: { x: number }, ...objectBranch },
            { type: 'null', ...branch },
          ],
        },
      },
    },
    defaultValue: { on: 0, p: { x: 3 } },
    errorReporter: {
      hasConsumer: () => true,
      report: ({ code }: { code: string }) => codes.push(code),
    },
  } as Parameters<typeof buildFieldNodeTree>[0]) as unknown as FieldNode;
  mountFieldNode(root);
  const closed = root.outputValue;
  root.find('/on')!.setValue(1);
  return { outputs: [closed, root.outputValue], codes };
};

/** The outputs are answers of the model. */
it('reads the condition of a null branch and warns of nothing', () => {
  const { outputs, codes } = open({ controls: { active: '/on === 1' } });
  // Null is the only type while the branch is chosen, so the object has no value there.
  expect(outputs).toEqual([{ on: 0, p: { x: 3 } }, { on: 1 }]);
  expect(codes).not.toContain(FormWarningCode.NullBranchIgnoredForForm);
});

const z = { properties: { z: { ...number, default: 3 } } };
it.each<[string, object]>([
  ['on a null branch', z],
  ['in a piece of a null branch', { allOf: [z] }],
  ['in a piece of a piece of a null branch', { allOf: [{ title: 'P' }, { allOf: [z] }] }],
  ['in a definition a piece of a null branch refers to', { allOf: [{ $ref: '#/$defs/z' }] }],
  ['in an open branch of a null branch', { anyOf: [z] }],
])('warns of properties %s, which make no field', (_, branch) => {
  const { outputs, codes } = open(branch, { z });
  expect(outputs).toEqual([
    { on: 0, p: { x: 3 } },
    { on: 1, p: { x: 3 } },
  ]);
  expect(codes.filter((code) => code === FormWarningCode.NullBranchIgnoredForForm)).toHaveLength(1);
});

it.each<[string, object, boolean]>([
  ['nothing else', {}, true],
  ['the object branch', { $ref: '#/$defs/z' }, false],
  ['a piece of the object branch', { allOf: [{ $ref: '#/$defs/z' }] }, false],
  ['a piece of a piece of the object branch', { allOf: [{ allOf: [{ $ref: '#/$defs/z' }] }] }, false],
  ['a piece of a definition in the object branch', { allOf: [{ $ref: '#/$defs/around' }] }, false],
])('warns of the properties of a definition in a null branch when it also stands in %s only if they make no field', (_, objectBranch, isWarned) => {
  const around = { allOf: [{ $ref: '#/$defs/z' }] };
  // The null branch comes to it by the same piece, so one declaration stands in both.
  for (const branch of [around, { allOf: [{ $ref: '#/$defs/around' }] }]) {
    const { codes } = open(branch, { z, around }, objectBranch);
    expect(codes.includes(FormWarningCode.NullBranchIgnoredForForm)).toBe(isWarned);
  }
});

it('warns of the properties of a definition that is the null branch, unless it stands in a piece as well', () => {
  const $defs = { nothing: { type: 'null', ...z }, toNothing: { $ref: '#/$defs/nothing' } };
  const list = (stated: object) => {
    const codes: string[] = [];
    blueprint(
      {
        type: 'object',
        $defs,
        properties: {
          p: { type: ['object', 'null'], oneOf: [{ type: 'object' }, { $ref: '#/$defs/toNothing' }], ...stated },
        },
      } as Parameters<typeof blueprint>[0],
      { collect: ({ code }) => codes.push(code) },
    );
    return codes.includes(FormWarningCode.NullBranchIgnoredForForm);
  };
  expect(list({})).toBe(true);
  expect(list({ allOf: [{ $ref: '#/$defs/toNothing' }] })).toBe(false);
});
