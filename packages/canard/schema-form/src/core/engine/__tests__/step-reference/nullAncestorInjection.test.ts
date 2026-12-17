import { expect, it } from 'vitest';

import { play } from './play';
import { step } from './step';

it('gives child defaults when an injection installs a nullable object whose source was null outside a load', () => {
  const schema = {
    type: 'object',
    properties: {
      box: {
        type: 'object',
        nullable: true,
        properties: {
          leaf: { type: 'number', default: 9 },
          status: { type: 'string', default: 'ready' },
          count: { type: 'number', default: 0 },
        },
      },
      trigger: {
        type: 'boolean',
        controls: {
          injectTo: (value: unknown) =>
            value === true ? { '/box/leaf': 7 } : undefined,
        },
      },
    },
  };

  const loaded = play(schema, { box: null, trigger: false });
  expect(loaded.readings.get('/box')).toMatchObject({
    isLive: true,
    keptSource: null,
    output: null,
  });
  expect(loaded.readings.get('/box/leaf')?.isLive).toBe(false);
  expect(loaded.readings.get('/box/status')?.isLive).toBe(false);
  expect(loaded.readings.get('/box/count')?.isLive).toBe(false);

  const written = step(schema, loaded.state, { path: '/trigger', value: true });
  expect(written.error).toBeUndefined();
  expect(written.calls.map(({ path, value }) => [path, value])).toEqual([
    ['/trigger', true],
  ]);
  expect(written.readings.get('')?.output).toEqual({
    box: { leaf: 7, status: 'ready', count: 0 },
    trigger: true,
  });
});
