import { describe, expect, it } from 'vitest';

import { createDispatchTree } from '@/schema-form/core/engine/__tests__/fixtures/createDispatchTree';
import {
  dispatchMount,
  dispatchValidate,
} from '@/schema-form/core/engine/processes/dispatch';

import type { ValidationIssue } from '../types/issue';
import { readFieldNodeErrors } from '../utils/read/readFieldNodeErrors';

/** Two issues of one verdict and those of two verdicts are judged by one question. */

const issue = (source: unknown): ValidationIssue => ({
  dataPath: '/name',
  keyword: 'custom',
  message: 'refused',
  source,
});

/** Open a form whose validator gives the verdicts in turn. */
const open = (...verdicts: ValidationIssue[][]) => {
  const { root } = createDispatchTree(
    { type: 'object', properties: { name: { type: 'string' } } },
    undefined,
    {
      compile: () => () => verdicts.shift()!,
      compileGuard: () => () => true,
    },
  );
  dispatchMount(root, {}, { deferValidation: true });
  return root;
};

const field = Symbol('field');
const hidden = (id: number) => Object.defineProperty({}, 'id', { value: id });
const named = (id: number) => Object.assign([1], { id });

describe.each<[string, (id: number) => unknown]>([
  ['a symbol key', (id) => ({ [field]: id })],
  ['a hidden key', hidden],
  ['a named key of a list', named],
  ['a hole in a list', (id) => ({ list: id === 1 ? Array(1) : [undefined] })],
  ['a plain key', (id) => ({ id })],
  ['a zero with a sign', (id) => ({ id: id === 1 ? 0 : -0 })],
  ['a circle', (id) => { const at: Record<string, unknown> = { id }; return Object.assign(at, { at: [at] }); }],
])('an original with %s', (_, create) => {
  it('that differs is kept beside the other and replaces the one of the last verdict', async () => {
    const [first, second] = [issue(create(1)), issue(create(2))];
    expect(await dispatchValidate(open([first, second]))).toEqual([first, second]);
    const root = open([first], [second]);
    await dispatchValidate(root);
    expect((await dispatchValidate(root))[0]).toBe(second);
    expect(readFieldNodeErrors(root.__childrenByName__!.name!)[0]).toBe(second);
    expect(root.runtime.globalErrors![0]).toBe(second);
  });

  it('that says the same is told once and keeps the list of the last verdict', async () => {
    const issues = [1, 1, 1].map((id) => issue(create(id)));
    expect(await dispatchValidate(open(issues))).toEqual([issues[0]]);
    const root = open([issue(create(1))], [issue(create(1))]);
    const verdict = await dispatchValidate(root);
    expect(await dispatchValidate(root)).toBe(verdict);
  });
});
