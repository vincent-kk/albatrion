import { describe, expect, it } from 'vitest';

import { mayWriteArguments } from '../utils/mayWriteArguments';

/** `a` and `b` stand for what the form gives, as `dependencies[0]` does in a compiled expression. */
describe('an expression whose text shows that it only reads', () => {
  it.each([
    'a.length > 3',
    'a === b',
    'a <= 1 && b >= 2 || a != b',
    '(a) && (b.c[0].d)',
    'a ? { x: b } : [...a, ...b]',
    'typeof (a) === "number"',
    '(a || []).some((row) => row.x > 3)',
    '(a || []).filter((row) => row.x).map(({ y }) => y).reduce((all, y) => all + y, 0)',
    'Object.keys(a || {}).length',
    '(a).map(Object.keys).length',
    '(a).every(Object.is)',
    'Math.max(...(a).map(Number)) .toFixed(2)',
    'new Date(a).getFullYear() > 2000',
    'JSON.parse(JSON.stringify(a))',
    '`${a}-${(b)}`',
  ])('is taken for one: %s', (code) => {
    expect(mayWriteArguments(code, false)).toBe(false);
  });

  it('may read the context, as long as it calls nothing', () => {
    expect(mayWriteArguments('(a).length > b.limit', true)).toBe(false);
  });
});

describe('an expression that writes into what it reads, or whose text leaves it open', () => {
  it.each([
    '(a || []).sort()[0]',
    '(a || [])\n  .reverse ()[0]',
    'a.sort?.()',
    'a["sort"]()',
    '(a.sort)()',
    'a.sort/* first */()',
    'a.sort // map\n()',
    'a.정map(b)',
    'Object.assign(a, b)',
    '{ a.x = 1; return a.x; }',
    'a.x += 1',
    'a.x <<= 1',
    'a.x >>>= 1',
    'a.x ??= 1',
    'a.x++ > 1',
    '--a.x > 1',
    'delete a.x',
    'tag`${a}`',
    '(a).map((row) => row.list.push(1))',
    'total(a)',
    '(a).some(Reflect.deleteProperty)',
    '(a).forEach(Object["assign"])',
    '(a).some(Reflect?.["deleteProperty"])',
    '(a).map(Array.prototype.sort)',
    '(a).map(({}).constructor.assign)',
    '(a).some(globalThis.Reflect.deleteProperty)',
    '[1, 2].forEach(a.push, a)',
  ])('is taken for one: %s', (code) => {
    expect(mayWriteArguments(code, false)).toBe(true);
  });

  /** A function of the context can have any name, and can be handed on without being called here. */
  it.each(['b.find(a)', '(a).forEach(b.mark)', '(b.tools).map(a)'])(
    'calls something while it reads the context: %s',
    (code) => {
      expect(mayWriteArguments(code, true)).toBe(true);
    },
  );
});
