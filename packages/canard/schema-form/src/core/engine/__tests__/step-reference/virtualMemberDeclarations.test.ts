import { expect, it } from 'vitest';

import { OutsideReferenceError } from './OutsideReferenceError';
import { JSON_VALUE_TYPES } from './fixtures/jsonValueTypes';
import { play } from './play';
import { step } from './step';
import type { Schema, Value } from './types';

/**
 * A form whose virtual group `group` covers the listed members of the root object.
 * @param properties - The root's real properties.
 * @param fields - The group's members in tuple order.
 * @param controls - The group's controls, member declarations included.
 * @param extra - Further root keywords, such as fragments or `controls.fields`.
 * @returns The authored root schema.
 */
const form = (
  properties: Record<string, Value>,
  fields: string[],
  controls: Record<string, Value>,
  extra: Record<string, Value> = {},
): Schema => ({
  type: 'object',
  ...extra,
  properties,
  options: { virtual: { group: { fields, controls } } },
});

/**
 * Load the data and return the root output.
 * @param schema - Authored root schema.
 * @param data - Loaded data.
 * @returns The published root output after the load.
 */
const load = (schema: Schema, data: Value): Value =>
  play(schema, data).readings.get('')?.output;

const failure = {
  kind: 'derived',
  path: '/group',
  schemaPath: '#/options/virtual/group/controls/derived',
};

it('gives a member the default only the group declares', () => {
  const schema = form({ a: { type: 'string' } }, ['a'], { default: ['group'] });
  expect(load(schema, {})).toEqual({ a: 'group' });
});

it('keeps the member default when the group declares only another key', () => {
  const schema = form(
    { src: { type: 'string' }, a: { type: 'string', default: 'own' } },
    ['a'],
    { derived: '[ ../src ]' },
  );
  const loaded = play(schema, {});
  expect(loaded.readings.get('')?.output).toEqual({ a: 'own' });
  const written = step(schema, loaded.state, { path: '/src', value: 's' });
  expect(written.readings.get('')?.output).toEqual({ src: 's', a: 's' });
});

it('selects the group default over the member own default', () => {
  const schema = form(
    { a: { type: 'string', default: 'own' }, b: { type: 'string' } },
    ['a', 'b'],
    { default: ['group a', 'group b'] },
  );
  expect(load(schema, {})).toEqual({ a: 'group a', b: 'group b' });
});

it('selects a parent fragment over the group and the group over a parent fields entry', () => {
  const schema = form(
    {
      on: { type: 'boolean' },
      a: { type: 'string', default: 'own' },
      b: { type: 'string' },
    },
    ['a', 'b'],
    { active: '../on === true', default: ['group', 'group'] },
    {
      allOf: [{ properties: { a: { default: 'fragment' } } }],
      controls: {
        fields: [{ targets: ['b'], controls: { default: 'fields' } }],
      },
    },
  );
  expect(load(schema, { on: true })).toEqual({
    on: true,
    a: 'fragment',
    b: 'group',
  });
  expect(load(schema, { on: false })).toEqual({
    on: false,
    a: 'fragment',
    b: 'fields',
  });
});

it('orders the group default between the member and the parent fragment', () => {
  const schema = form(
    {
      on: { type: 'boolean' },
      a: { type: JSON_VALUE_TYPES, default: 'own' },
      b: { type: JSON_VALUE_TYPES, default: 'own' },
      c: { type: JSON_VALUE_TYPES, default: 'own' },
    },
    ['a', 'b', 'c'],
    { active: '../on === true', default: ['group', undefined, 'group'] },
    { allOf: [{ properties: { c: { default: 'fragment' } } }] },
  );
  expect(load(schema, { on: true })).toEqual({
    on: true,
    a: 'group',
    c: 'fragment',
  });
  expect(load(schema, { on: false })).toEqual({
    on: false,
    a: 'own',
    b: 'own',
    c: 'fragment',
  });
});

it('selects the group derived over the member own derived', () => {
  const schema = form(
    {
      own: { type: 'string' },
      src: { type: 'string' },
      a: { type: 'string', controls: { derived: '../own' } },
    },
    ['a'],
    { derived: '[ ../src + "!" ]' },
  );
  const loaded = play(schema, { own: 'o', src: 's' });
  expect(loaded.readings.get('/a')?.output).toBe('s!');
  const written = step(schema, loaded.state, { path: '/own', value: 'p' });
  expect(written.readings.get('/a')?.output).toBe('s!');
});

it('lets an undefined element win over the member own default and supply none', () => {
  const schema = form(
    {
      a: { type: 'string', default: 'own' },
      b: { type: 'string', default: 'own' },
    },
    ['a', 'b'],
    { default: [undefined, 'x'] },
  );
  expect(load(schema, {})).toEqual({ b: 'x' });
});

it('refuses a default tuple whose length differs from the member list', () => {
  const schema = form({ a: { type: 'string' } }, ['a'], {
    default: ['one', 'two'],
  });
  expect(() => load(schema, {})).toThrow(OutsideReferenceError);
});

it.each([['[ ../src , ../src ]'], ['../src']])(
  'fails the derived %s that is not a tuple of the member count and keeps the held value',
  (derived) => {
    const schema = form(
      { src: { type: 'string' }, a: { type: 'string' } },
      ['a'],
      { derived },
    );
    const loaded = play(schema, { a: 'held' });
    const written = step(schema, loaded.state, { path: '/src', value: 's' });
    expect(written.readings.get('/a')?.output).toBe('held');
    expect(written.failures).toEqual([expect.objectContaining(failure)]);
  },
);

it('makes the group declarations ineligible while the group active is false', () => {
  const schema = form(
    {
      on: { type: 'boolean' },
      src: { type: 'string' },
      a: { type: 'string', default: 'own' },
    },
    ['a'],
    { active: '../on === true', derived: '[ ../src ]' },
  );
  const loaded = play(schema, { on: false, src: 's' });
  expect(loaded.readings.get('/a')?.output).toBe('own');
  const opened = step(schema, loaded.state, { path: '/on', value: true });
  expect(opened.readings.get('/a')?.output).toBe('s');
  const closed = step(schema, opened.state, { path: '/on', value: false });
  const moved = step(schema, closed.state, { path: '/src', value: 't' });
  expect(moved.readings.get('/a')?.output).toBe('s');
});

it('applies the group declarations to an inactive member once it is live', () => {
  const schema = form(
    {
      aOn: { type: 'boolean' },
      src: { type: 'string' },
      a: { type: 'string', controls: { active: '../aOn === true' } },
      b: { type: 'string', controls: { active: '../aOn === true' } },
    },
    ['a', 'b'],
    { default: ['group', undefined], derived: '[ undefined , ../src ]' },
  );
  const loaded = play(schema, { aOn: false });
  const written = step(schema, loaded.state, { path: '/src', value: 's' });
  expect(written.readings.get('/a')?.isLive).toBe(false);
  expect(written.readings.get('/b')?.isLive).toBe(false);
  const opened = step(schema, written.state, { path: '/aOn', value: true });
  expect(opened.readings.get('')?.output).toEqual({
    aOn: true,
    src: 's',
    a: 'group',
    b: 's',
  });
});

it('fills only the members the loaded data leaves empty', () => {
  const schema = form(
    { a: { type: 'string' }, b: { type: 'string' } },
    ['a', 'b'],
    { default: ['group a', 'group b'] },
  );
  expect(load(schema, { a: 'loaded' })).toEqual({ a: 'loaded', b: 'group b' });
});

it('keeps an edited member value until the group derived is stale', () => {
  const schema = form(
    { src: { type: 'string' }, a: { type: 'string' } },
    ['a'],
    { derived: '[ ../src ]' },
  );
  const loaded = play(schema, { src: 'x' });
  expect(loaded.readings.get('/a')?.output).toBe('x');
  const edited = step(schema, loaded.state, { path: '/a', value: 'manual' });
  expect(edited.readings.get('/a')?.output).toBe('manual');
  const moved = step(schema, edited.state, { path: '/src', value: 'y' });
  expect(moved.readings.get('/a')?.output).toBe('y');
});
