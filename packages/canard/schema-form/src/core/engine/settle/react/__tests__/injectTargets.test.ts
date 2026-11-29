import { describe, expect, it } from 'vitest';

import { FormErrorCode } from '@/schema-form/errors';

import { collectInjects } from '../utils/injects/collectInjects';
import { makeInjectionView } from './fixtures/makeInjectionView';
import { makeReactionView } from './fixtures/makeReactionView';

describe.each([
  { sourcePath: '/source', sourceSteps: ['source'], parent: [] },
  {
    sourcePath: '/rows/1/source',
    sourceSteps: ['rows', 1, 'source'],
    parent: ['rows', '1'],
  },
])(
  'injection destinations from $sourcePath',
  ({ sourcePath, sourceSteps, parent }) => {
    const source = sourceSteps.map(String);
    it.each([
      { address: '', target: source },
      { address: 'x', target: [...source, 'x'] },
      { address: './x', target: [...source, 'x'] },
      { address: '../x', target: [...parent, 'x'] },
      { address: '../../../up', target: ['up'] },
      { address: '/x/y', target: ['x', 'y'] },
      { address: '/a/./b', target: ['a', 'b'] },
      { address: '@', target: undefined },
      { address: '/x/@', target: undefined },
      { address: '/x/*', target: undefined },
      { address: '/a~1b', target: ['a/b'] },
      { address: '/x/%40', target: ['x', '@'] },
      { address: '/object/1', target: ['object', '1'] },
      { address: '/values/1', target: ['values', '1'] },
    ])(
      'resolves or refuses "$address" when returned by a handler',
      ({ address, target }) => {
        const view = makeInjectionView(
          true,
          [() => ({ [address]: 'written' })],
          { dataPath: sourcePath },
          undefined,
          sourceSteps,
        );
        const { rule } = view.injects[0];
        const layer = collectInjects(makeReactionView(), view);
        const { writes, evaluations } = layer.collectWrites();
        expect(layer.firings).toEqual([rule]);
        expect(evaluations).toHaveLength(1);
        expect(evaluations[0]).toMatchObject({
          instance: rule.instance,
          declaration: rule.declaration,
        });
        if (target === undefined) {
          expect(writes).toEqual([]);
          expect(evaluations[0].error).toMatchObject({
            code: FormErrorCode.InjectTargetMissing,
            details: {
              path: address,
              cause: address,
              sourcePath,
              schemaPath: rule.schemaPath,
            },
          });
        } else {
          expect(writes).toEqual([
            {
              target: { segments: target },
              value: 'written',
              mode: 'replace',
              origin: { kind: 'inject', rule, returnIndex: 0 },
            },
          ]);
          expect(evaluations[0].error).toBeUndefined();
        }
      },
    );
  },
);

describe('a firing whose handler returns a reserved address', () => {
  it('discards every write of a firing whose handler returns a reserved address and keeps other firings', () => {
    const view = makeInjectionView(true, [
      () => ({ '/before': 1, '/x/@': 2, '/x/*': 3, '/after': 4 }),
      () => ({ '/other': 5 }),
    ]);
    const layer = collectInjects(makeReactionView(), view);
    const { writes, evaluations } = layer.collectWrites();
    expect(writes).toHaveLength(1);
    expect(writes[0].target).toEqual({ segments: ['other'] });
    expect(evaluations).toHaveLength(2);
    expect(evaluations[0].error).toMatchObject({
      code: FormErrorCode.InjectTargetMissing,
      details: { path: '/x/@' },
    });
    expect(evaluations[1].error).toBeUndefined();
  });
});
