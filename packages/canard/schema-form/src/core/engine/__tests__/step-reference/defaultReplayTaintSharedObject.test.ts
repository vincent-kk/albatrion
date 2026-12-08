import { EMPTY_ARRAY, EMPTY_OBJECT } from '@winglet/common-utils/constant';

import { expect, it } from 'vitest';

import { createTaintJudge } from './fixtures/defaultReplay/createTaintJudge';

/** Node holder whose source value is observed by the taint judge. */
class SourceNode {
  /** Public address of the source holder. */
  readonly path = '/x';

  /**
   * Publish the exact observed source reference.
   * @param source - Object present in the internal source binding
   */
  constructor(readonly source: object) {}

  /** Accept the judge's subscription for this node, which emits no events. */
  subscribe() {}
}

it.each([
  ['allows the package empty object as a node source', EMPTY_OBJECT, []],
  ['reports an independently frozen empty record handed to a node as its source', Object.freeze({}),
    [{ step: 0, holder: 'node /x source', origin: 'step 0 solved.binding.object' }]],
] as const)('%s', (_description, source, expected) => {
  const judge = createTaintJudge({ schema: { type: 'object' }, value: {} });
  judge.created(new SourceNode(source));
  judge.internals.push(['solved', { binding: { object: source } }]);
  judge.check();
  expect(judge.crossings).toStrictEqual(expected);
});


it('reports the engine empty-rank identity even if the caller supplies the singleton as data', () => {
  const judge = createTaintJudge({ schema: { type: 'array' }, value: EMPTY_ARRAY });
  judge.created(new SourceNode(EMPTY_ARRAY));
  judge.internals.push(['solved', { rank: EMPTY_ARRAY }]);
  judge.check();
  expect(judge.crossings).toStrictEqual([
    { step: 0, holder: 'node /x source', origin: 'step 0 solved.rank' },
  ]);
});
