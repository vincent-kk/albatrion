import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { FormErrorCode } from '@/schema-form/errors';

import { readTypedPath } from '../../../../structures/state/utils/address/readTypedPath';
import * as expansion from '../../utils/instances/expandPropertyRegion';
import * as folding from '../utils/install/proposal/foldWrite';
import { fireHandler } from './fixtures/fireHandler';

/**
 * A recursive property has no field before it opens. A write opens the ones on its way, so that their declared names are
 * asked, and nothing else: a property that opened for a write that changes nothing costs a form fields it never shows.
 */
const number = { type: 'number' };
const nullable = (properties: object) => ({
  type: ['object', 'null'],
  properties,
});
/** `s` holds `in`, which holds a list of `s`. */
const ring = nullable({
  in: nullable({
    p: number,
    kids: { type: 'array', items: { $ref: '#/properties/s' } },
  }),
});
/** Each `next` is the definition again, without a list or a condition that ends it. */
const chain = nullable({ p: number, next: { $ref: '#/properties/s' } });
const below = (levels: number) => '/s' + '/next'.repeat(levels) + '/p';

/** The properties that opened while a write was folded, in order. */
let opened: string[] = [];
beforeEach(() => {
  opened = [];
  let isFolding = false;
  const { expandPropertyRegion } = expansion;
  const { foldWrite } = folding;
  vi.spyOn(expansion, 'expandPropertyRegion').mockImplementation(
    (state, id) => {
      const isOpened = expandPropertyRegion(state, id);
      if (isOpened && isFolding)
        opened.push('/' + readTypedPath(state, id).join('/'));
      return isOpened;
    },
  );
  vi.spyOn(folding, 'foldWrite').mockImplementation((...write) => {
    isFolding = true;
    const isFolded = foldWrite(...write);
    isFolding = false;
    return isFolded;
  });
});
afterEach(() => vi.restoreAllMocks());

it.each([
  ['the object around it', { '/s': { in: { p: 5 } } }, []],
  ['itself', { '/s/in': { p: 5 } }, []],
  ['a field in it', { '/s/in/p': 5 }, ['/s/in']],
  ['two fields in it', { '/s/in/p': 5, '/s/in/kids': [null] }, ['/s/in']],
])('a write of %s opens no level below the one it names', (_, write, names) => {
  const { root } = fireHandler({ s: ring }, { s: null }, write);
  expect(opened).toEqual(names);
  expect(root.find('/s/in/p')!.value).toBe(5);
});

it.each([1, 600])(
  'a write %i levels below a null that came with the input opens nothing',
  (levels) => {
    const write = { [below(levels)]: 5 };
    const form = fireHandler({ s: chain }, { s: null }, write, 'load');
    expect(form.error).toBeUndefined();
    expect(form.output).toEqual({ s: null });
    expect(opened).toEqual([]);
  },
);

it('a write 600 levels down ends with the structure limit, and its input is undone', () => {
  const write = { [below(600)]: 5 };
  const form = fireHandler({ s: chain, other: number }, { s: null }, write);
  expect(opened).toHaveLength(600);
  expect(form.error).toMatchObject({
    code: FormErrorCode.BudgetExceeded,
    details: { cause: 'structureLimit' },
  });
  expect(form.output).toEqual({ s: null });
  form.root.find('/other')!.setValue(3);
  expect(form.root.outputValue).toEqual({ s: null, other: 3 });
});
