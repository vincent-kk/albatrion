import { expect, it } from 'vitest';

import { createTaintJudge } from './fixtures/defaultReplay/createTaintJudge';

it('leaves an engine map beneath an otherwise plain producer result reportable', () => {
  const judge = createTaintJudge({ schema: { type: 'object' }, value: {} }, true);
  const map = new Map([['rank', [1]]]);
  const result = { map };
  judge.modelValue('test producer', result);
  judge.internals.push(['solved', { container: map }]);
  judge.handlerCall([result]);
  judge.check();
  expect(judge.crossings).toStrictEqual([
    { step: 0, holder: 'handler 0.0.map', origin: 'step 0 solved.container' },
  ]);
});

it('records the constructor of each admitted opaque leaf from a producer', () => {
  const judge = createTaintJudge({ schema: { type: 'object' }, value: {} }, true);
  const leaves = {
    date: new Date(123),
    file: new File(['x'], 'test.txt'),
    blob: new Blob(['x']),
  };
  judge.modelValue('test producer', leaves);
  judge.internals.push(['solved', leaves]);
  judge.handlerCall(Object.values(leaves));
  judge.check();
  expect(judge.crossings).toStrictEqual([]);
  expect(judge.modelValueAudit?.nonPlainLeaves).toEqual(
    expect.arrayContaining(['Date', 'File', 'Blob'].map(constructorName =>
      ({ producer: 'test producer', constructorName }))),
  );
});
