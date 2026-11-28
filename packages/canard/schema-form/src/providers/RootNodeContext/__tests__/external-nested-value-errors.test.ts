import { assert, expect, it } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';
import { FieldNodeEventType, ValidationMode } from '@/schema-form/core';

import { applyFormErrors } from '../utils/applyFormErrors';

const schema = {
  type: 'object',
  properties: {
    host: {
      type: 'object',
      properties: {
        inactive: { type: 'string', controls: { active: false } },
      },
    },
    sender: { type: 'string' },
  },
} as const;

it.each(['Form errors', 'root setExternalErrors', 'child setExternalErrors'])(
  '%s keeps explicit assignments and routes only the form list by data path',
  (source) => {
    const root = nodeFromJSONSchema({
      jsonSchema: schema,
      defaultValue: { host: {}, sender: 'value' },
      deferMountValidation: true,
    });
    const host = root.find('/host');
    const sender = root.find('/sender');
    assert.isNotNull(host);
    assert.isNotNull(sender);
    expect(root.find('/host/inactive')).toBeNull();
    expect(root.find('/host/unknown/inner')).toBeNull();

    const undefinedPosition = {
      dataPath: '/host/unknown/inner',
      message: 'Unknown',
    };
    const absentField = { dataPath: '/host/inactive', message: 'Inactive' };
    const errors = [undefinedPosition, absentField];
    if (source === 'Form errors') applyFormErrors(root, errors);
    else if (source === 'root setExternalErrors')
      root.setExternalErrors(errors);
    else sender.setExternalErrors(errors);

    expect(root.globalErrors).toEqual(errors);
    expect
      .soft(host.nestedValueErrors)
      .toEqual(source === 'Form errors' ? [undefinedPosition] : []);
    expect(host.errors).toEqual([]);
    expect(root.errors).toEqual(errors);
    expect(sender.errors).toEqual(
      source === 'child setExternalErrors' ? errors : [],
    );
    expect.soft(root.nestedValueErrors).toEqual([]);
    expect(sender.nestedValueErrors).toEqual([]);
  },
);

it('clears and replaces the nested issues assigned by the form without repeating the event', () => {
  const root = nodeFromJSONSchema({
    jsonSchema: schema,
    defaultValue: { host: {} },
    deferMountValidation: true,
  });
  const host = root.find('/host');
  assert.isNotNull(host);
  const empty = host.nestedValueErrors;
  const seen: (typeof host.nestedValueErrors)[] = [];
  host.subscribe(({ type }) => {
    if (type & FieldNodeEventType.UpdateNestedValueError)
      seen.push(host.nestedValueErrors);
  });
  const first = [{ dataPath: '/host/extra', message: 'first' }];
  const second = [{ dataPath: '/host/other', message: 'second' }];
  applyFormErrors(root, first);
  expect(host.nestedValueErrors).toEqual(first);
  const delivered = host.nestedValueErrors;
  applyFormErrors(root, [...first], first);
  expect(host.nestedValueErrors).toBe(delivered);
  applyFormErrors(root, second, first);
  expect(host.nestedValueErrors).toEqual(second);
  applyFormErrors(root, [], second);
  expect(host.nestedValueErrors).toBe(empty);
  expect(root.globalErrors).toEqual([]);
  expect(seen).toEqual([first, second, []]);
  expect(host.revision(FieldNodeEventType.UpdateNestedValueError)).toBe(3);
});

it('leaves an undefined descendant of an absent defined field only in the root list', () => {
  const root = nodeFromJSONSchema({
    jsonSchema: schema,
    defaultValue: { host: {} },
    deferMountValidation: true,
  });
  const errors = [{ dataPath: '/host/inactive/extra', message: 'absent' }];
  applyFormErrors(root, errors);
  expect(root.errors).toEqual(errors);
  expect(root.nestedValueErrors).toEqual([]);
  expect(root.find('/host')?.nestedValueErrors).toEqual([]);
});

it('assigns a Form error below a terminal value to that node’s own errors', () => {
  const root = nodeFromJSONSchema({
    jsonSchema: {
      type: 'object',
      properties: { terminal: { type: 'object', options: { terminal: true } } },
    },
    defaultValue: { terminal: { inner: 'value' } },
    deferMountValidation: true,
  });
  const terminal = root.find('/terminal');
  assert.isNotNull(terminal);
  const errors = [{ dataPath: '/terminal/inner', message: 'Invalid value' }];

  applyFormErrors(root, errors);
  expect(terminal.errors).toEqual(errors);
  expect(terminal.nestedValueErrors).toEqual([]);
  expect(root.globalErrors).toEqual(errors);

  applyFormErrors(root, [], errors);
  expect(terminal.errors).toEqual([]);
});

it('merges external issues before validator issues and publishes only changed nested lists', async () => {
  const external = { dataPath: '/host/server', message: 'server' };
  const issue = { dataPath: '/host/local', message: 'validator' };
  const root = nodeFromJSONSchema({
    jsonSchema: schema,
    defaultValue: { host: {} },
    validationMode: ValidationMode.OnRequest,
    validator: {
      compile: () => () => [{ ...issue }],
      compileGuard: () => () => true,
    },
    deferMountValidation: true,
  });
  const host = root.find('/host');
  assert.isNotNull(host);
  const seen: (typeof host.nestedValueErrors)[] = [];
  host.subscribe(({ type }) => {
    if (type & FieldNodeEventType.UpdateNestedValueError)
      seen.push(host.nestedValueErrors);
  });
  applyFormErrors(root, [external]);
  const issues = await root.validate();
  expect(issues).toEqual([issue]);
  expect(root.globalErrors).toEqual([external, issue]);
  const combined = host.nestedValueErrors;
  expect(combined).toEqual([external, issue]);
  expect(await root.validate()).toBe(issues);
  expect(host.nestedValueErrors).toBe(combined);

  applyFormErrors(root, [], [external]);
  expect(host.nestedValueErrors).toEqual(issues);
  expect(host.errors).toEqual([]);
  expect(root.globalErrors).toBe(issues);
  expect(seen).toEqual([[external], [external, issue], [issue]]);
});
