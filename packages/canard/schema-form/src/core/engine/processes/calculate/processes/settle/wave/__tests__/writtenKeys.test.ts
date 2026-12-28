import { describe, expect, it } from 'vitest';

import { SetValueOption } from '@/schema-form/core/surface';

import { fireHandler } from './fixtures/fireHandler';

const number = { type: 'number' };

describe('a key a handler wrote', () => {
  const box = { type: 'object', properties: { a: number } };

  it.each([{}, { additionalProperties: false }])(
    'is in the source and the extras of its object as if the caller had merged it, with %o',
    (closed) => {
      const properties = { box: { ...box, ...closed } };
      const { root } = fireHandler(
        properties,
        { box: { a: 1 } },
        { '/box/t': 5 },
      );
      const { root: merged } = fireHandler(
        properties,
        { box: { a: 1 } },
        undefined,
      );
      merged.setValue({ box: { t: 5 } }, SetValueOption.Merge);
      const [written, given] = [root, merged].map((form) => form.find('/box')!);
      expect(written.outputValue).toEqual({ a: 1, t: 5 });
      expect(written.source).toEqual(given.source);
      expect(written.extras).toEqual({ t: 5 });
      expect(given.extras).toEqual({ t: 5 });
      expect(root.find('/box/t')).toBeNull();
    },
  );

  it('is read by a formula and by the handler of its object in the next wave', () => {
    const seen: unknown[] = [];
    const inject = (value: unknown) => void seen.push(value);
    const { output } = fireHandler(
      {
        before: { ...number, controls: { derived: '/box/t + 1' } },
        box: { ...box, controls: { inject } },
        after: { ...number, controls: { derived: '/box/t * 2' } },
      },
      { box: { a: 1 } },
      { '/box/t': 5 },
    );
    expect(output).toEqual({ before: 6, box: { a: 1, t: 5 }, after: 10 });
    expect(seen).toEqual([{ a: 1 }, { a: 1, t: 5 }]);
  });

  it('gives an object without a value an empty one when only a clearing reaches it', () => {
    const { root } = fireHandler({ box }, {}, { '/box/t': undefined });
    expect(root.find('/box')!.value).toEqual({});
  });

  it('can change again beside what the load brought, while the load settles', () => {
    const properties = {
      box,
      then: {
        ...number,
        controls: {
          inject: (value: unknown) =>
            value === 1 ? { '/box/t/v': 6, '/box/t/u': 6 } : undefined,
        },
      },
    };
    const { output } = fireHandler(
      properties,
      { box: { t: { u: 1 } } },
      { '/box/t/v': 5, '/then': 1 },
      'load',
    );
    expect(output).toEqual({ box: { t: { u: 1, v: 6 } }, then: 1 });
  });

  it('changes nothing when it is written with the value it has', () => {
    const { root } = fireHandler(
      { box },
      { box: { a: 1, t: { u: 5 } } },
      { '/box/t': { u: 5 }, '/box/t/u': 5 },
    );
    const { root: other } = fireHandler(
      { box },
      { box: { a: 1, t: { u: 5 } } },
      undefined,
    );
    expect(root.find('/box')!.revision()).toBe(other.find('/box')!.revision());
  });

  it('leaves a field its own value, which goes when the field is cleared later', () => {
    const { root } = fireHandler({ box }, { box: { a: 1 } }, { '/box/t': 5 });
    root.find('/box/a')!.setValue(undefined);
    expect(root.find('/box')!.value).toEqual({ t: 5 });
    expect(root.find('/box')!.source).toEqual({ t: 5 });
  });

  it('has no name that was returned without a value', () => {
    const { output } = fireHandler(
      { box },
      { box: {} },
      { '/box/t': { u: undefined, v: { w: undefined } } },
    );
    expect(output).toStrictEqual({ box: { t: { v: {} } } });
  });
});
