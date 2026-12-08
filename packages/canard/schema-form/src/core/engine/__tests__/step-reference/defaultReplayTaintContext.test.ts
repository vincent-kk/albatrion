import { expect, it } from 'vitest';

import { buildFieldNodeTree, mountFieldNode, setContext } from '@/schema-form/core/surface';

import { ValidationMode } from '../../types/state';

import { createTaintJudge } from './fixtures/defaultReplay/createTaintJudge';

/** Three independent recipients of the accepted context identity. */
const holders = ['context', '__runtime__.context', '__runtime__.deliveredContext'] as const;

it.each([
  ['equal', 'accepted'], ['equal', 'all'],
  ...holders.map(holder => ['equal', holder] as const),
  ['changed', 'accepted'], ['changed', 'all'],
  ...holders.map(holder => ['changed', holder] as const),
] as const)('checks context identity when the request is %s and the divergent recipient is %s', (change, divergence) => {
  const previous = { roles: [1, Number.NaN], show: true };
  const requested = { show: true, roles: [change === 'equal' ? 1 : 2, Number.NaN] };
  const scene = { schema: { type: 'object' as const }, value: {}, context: previous,
    operations: [{ kind: 'context' as const, value: requested }] };
  const judge = createTaintJudge(scene);
  const node = { path: '/target', context: previous,
    __runtime__: { context: previous, deliveredContext: previous }, subscribe() {} };
  judge.created(node);
  judge.check();

  const expected = change === 'equal' ? previous : requested;
  const other = change === 'equal' ? requested : previous;
  const value = (holder: (typeof holders)[number]) =>
    divergence === holder || divergence === 'all' ? other : expected;
  node.context = value('context');
  node.__runtime__.context = value('__runtime__.context');
  node.__runtime__.deliveredContext = value('__runtime__.deliveredContext');
  judge.check();

  expect(judge.contextMismatches).toStrictEqual(holders
    .filter(holder => divergence === holder || divergence === 'all')
    .map(holder => 'step 1 node /target ' + holder));
});


it('follows the live binding context through a detached node and its two runtime holders', () => {
  const previous = { role: 'previous' };
  const requested = { role: 'current' };
  const root = buildFieldNodeTree({
    jsonSchema: { type: 'object', properties: {
      enabled: { type: 'boolean' },
      child: { type: 'number', controls: { active: '../enabled' } },
    } },
    defaultValue: { enabled: true, child: 1 },
    validationMode: ValidationMode.None,
    context: previous,
  });
  mountFieldNode(root, undefined, undefined, { deferValidation: false });
  const retired = root.find('/child');
  expect(retired?.context).toBe(previous);
  root.find('/enabled')?.setValue(false);
  expect(root.find('/child')).toBeNull();
  expect(Reflect.get(retired!, 'isDetached')).toBe(true);
  const runtime = Reflect.get(retired!, '__runtime__');
  setContext(root, requested);
  expect(retired?.context).toBe(requested);
  expect(runtime.context).toBe(requested);
  expect(runtime.deliveredContext).toBe(requested);
});
