import { expect, it } from 'vitest';

import { play } from './play';
import { step } from './step';

/** List whose admission can change while its stored positions survive. */
const gatedList = {
  type: 'object',
  properties: {
    flag: { type: 'boolean' },
    list: {
      type: 'array',
      controls: { active: '../flag === true' },
      items: { type: 'string', default: 'D' },
    },
  },
};

it('stores a null placeholder until a fresh load fills the rejected position', () => {
  const schema = {
    type: 'array',
    items: { type: 'string', default: 'default' },
  };
  const before = play(schema, ['kept'], {
    kind: 'push',
    path: '',
    value: undefined,
  });
  expect(before.readings.get('')?.output).toEqual(['kept', 'default']);
  const cleared = step(schema, before.state, { path: '/0', value: undefined });
  expect(cleared.readings.get('/0')).toMatchObject({
    keptSource: null,
    value: undefined,
    output: null,
  });
  const reload = play(schema, cleared.readings.get('')?.output);
  expect(reload.readings.get('')?.output).toEqual(['default', 'default']);
  expect(reload.readings.get('/0')).toMatchObject({
    keptSource: 'default',
    value: 'default',
    output: 'default',
  });
});

it('keeps the array slot and fills its new lifetime on re-entry', () => {
  const loaded = play(gatedList, { flag: true, list: ['x', 'y'] });
  const cleared = step(gatedList, loaded.state, {
    path: '/list/1',
    value: undefined,
  });
  const hidden = step(gatedList, cleared.state, {
    path: '/flag',
    value: false,
  });
  const reopened = step(gatedList, hidden.state, {
    path: '/flag',
    value: true,
  });
  const position = cleared.state.sources.children
    .get('list')
    ?.children.get('1');
  expect(position).toBeDefined();
  expect(
    reopened.state.sources.children.get('list')?.children.get('1')?.id,
  ).toBe(position?.id);
  expect(reopened.readings.get('/list/1')?.instance).not.toBe(
    position?.instance,
  );
  expect(reopened.readings.get('/list/1')).toMatchObject({
    isLive: true,
    keptSource: 'D',
    value: 'D',
    output: 'D',
  });
  expect(reopened.readings.get('/list')?.output).toEqual(['x', 'D']);
});

it('keeps a live null empty and fills a rejected null on readmission', () => {
  const written = play(
    gatedList,
    { flag: true, list: ['x', 'y'] },
    { path: '/list/1', value: null },
  );
  const hidden = step(gatedList, written.state, {
    path: '/flag',
    value: false,
  });
  const reopened = step(gatedList, hidden.state, {
    path: '/flag',
    value: true,
  });
  const loaded = play(
    gatedList,
    { flag: false, list: ['x', null] },
    { path: '/flag', value: true },
  );

  const cleared = play(
    gatedList,
    { flag: true, list: ['x', 'y'] },
    { path: '/list/1', value: undefined },
  );

  for (const result of [written, cleared]) {
    expect(result.readings.get('/list/1')).toMatchObject({
      isLive: true,
      types: ['string'],
      keptSource: null,
      value: undefined,
      output: null,
    });
    expect(result.readings.get('/list')?.output).toEqual(['x', null]);
  }
  for (const result of [reopened, loaded]) {
    expect(result.readings.get('/list/1')).toMatchObject({
      isLive: true,
      types: ['string'],
      keptSource: 'D',
      value: 'D',
      output: 'D',
    });
    expect(result.readings.get('/list')?.output).toEqual(['x', 'D']);
  }
});
