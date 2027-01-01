import { describe, expect, it } from 'vitest';

import {
  type DispatchTestNode,
  createDispatchTree,
} from '@/schema-form/core/engine/__tests__/fixtures/createDispatchTree';
import type { BlueprintSchema } from '@/schema-form/core/engine/structures/blueprint';
import {
  dispatchMount,
  dispatchValidate,
} from '@/schema-form/core/engine/processes/dispatch';

import type { ValidationIssue } from '../types/issue';
import type { Validator } from '../types/validator';
import { readFieldNodeErrors } from '../utils/read/readFieldNodeErrors';
import { routeOracleValidators } from './fixtures/routeOracle/routeOracleValidators';

/** An object that names one definition for `next` in both of its branches. */
const createBranches = (target: string) => ({
  type: ['object', 'null'],
  controls: { discriminator: 'kind' },
  properties: { kind: { type: 'string' }, value: { type: 'string', minLength: 3 } },
  oneOf: [
    { properties: { kind: { const: 'a' }, next: { $ref: target } } },
    { properties: { kind: { const: 'b' }, next: { $ref: target } } },
  ],
});

const leaf = {
  type: 'object',
  properties: { value: { type: 'string', minLength: 3 } },
};

/** Two branches that lead to one leaf. */
const twice = {
  type: 'object',
  properties: { u: createBranches('#/$defs/leaf') },
  $defs: { leaf },
} as BlueprintSchema;

/** A definition that leads to itself by both of its branches. */
const recursive = {
  type: 'object',
  properties: { u: { $ref: '#/$defs/node' } },
  $defs: { node: createBranches('#/$defs/node') },
} as BlueprintSchema;

/** Find a node by the names from the root. */
const find = (root: DispatchTestNode, names: readonly string[]) =>
  names.reduce((node, name) => node.__childrenByName__![name], root);

/** Open a form, validate it, and give its root with the verdict. */
const validate = async (
  schema: BlueprintSchema,
  value: unknown,
  validator: Validator,
) => {
  const { root } = createDispatchTree(schema, undefined, validator);
  dispatchMount(root, value, { deferValidation: true });
  return { root, verdict: await dispatchValidate(root) };
};

/** A validator that answers with the given list. */
const answer = (issues: readonly ValidationIssue[]): Validator => ({
  compile: () => () => issues,
  compileGuard: () => () => true,
});

const tooShort = ({ keyword }: ValidationIssue) => keyword === 'minLength';

// filid:contract validation-route
describe.each(routeOracleValidators)(
  '$name says once what two branches with one definition find',
  ({ create }) => {
    it('at the field, in the list of the form and in the verdict', async () => {
      const { root, verdict } = await validate(
        twice,
        { u: { kind: 'a', value: 'long', next: { value: 'x' } } },
        create(),
      );
      const errors = readFieldNodeErrors(find(root, ['u', 'next', 'value']));
      expect(errors.map(({ dataPath }) => dataPath)).toEqual(['/u/next/value']);
      expect(root.runtime.globalErrors!.filter(tooShort)).toEqual(errors);
      expect(verdict.filter(tooShort)).toEqual(errors);
    });

    it('at every level of a recursion', async () => {
      const value = [1, 2, 3, 4].reduce<object | null>(
        (next) => ({ kind: 'a', value: 'x', next }),
        null,
      );
      const { root, verdict } = await validate(recursive, { u: value }, create());
      const places = [0, 1, 2, 3].map((level) => [
        'u',
        ...Array.from({ length: level }, () => 'next'),
        'value',
      ]);
      expect(
        places.map((names) => readFieldNodeErrors(find(root, names)).length),
      ).toEqual([1, 1, 1, 1]);
      expect(verdict.filter(tooShort)).toHaveLength(4);
    });
  },
);

// filid:contract validation-route
describe('issues of one verdict', () => {
  const schema: BlueprintSchema = {
    type: 'object',
    properties: { name: { type: 'string' } },
  };
  /** A fresh copy each time, as a validator reports it. */
  const issue = (more: Partial<ValidationIssue> = {}): ValidationIssue => ({
    dataPath: '/name',
    schemaPath: '#/properties/name/minLength',
    keyword: 'minLength',
    message: 'too short',
    details: { limit: 3 },
    source: { params: { limit: 3 } },
    ...more,
  });

  it('keep the first of the same ones and their order', async () => {
    const [first, second, third] = [
      issue(),
      issue({ keyword: 'pattern' }),
      issue({ dataPath: '' }),
    ];
    const { root, verdict } = await validate(
      schema,
      {},
      answer([first, issue(), second, issue(), third, issue({ dataPath: '' })]),
    );
    expect(verdict).toEqual([first, second, third]);
    [first, second, third].forEach((kept, index) =>
      expect(verdict[index]).toBe(kept),
    );
    expect(root.runtime.globalErrors).toBe(verdict);
  });

  it('all stay when they differ in anything', async () => {
    const { schemaPath: _, ...withoutSchemaPath } = issue();
    const issues = [
      issue(),
      issue({ dataPath: '' }),
      issue({ schemaPath: '#/$defs/name/minLength' }),
      issue({ keyword: 'pattern' }),
      issue({ message: 'too short, again' }),
      issue({ rejectedKey: 'name' }),
      issue({ details: { limit: 4 } }),
      issue({ details: { limit: '3' } }),
      issue({ source: { params: { limit: 3 }, data: 'x' } }),
      withoutSchemaPath,
    ];
    expect((await validate(schema, {}, answer(issues))).verdict).toBe(issues);
  });

  /** Two values that differ only in what enumerable string keys do not show. */
  const field = Symbol('field');
  const hidden = (id: number) => Object.defineProperty({}, 'id', { value: id });
  const named = (id: number) => Object.assign([1], { id });
  it.each([
    { what: 'a symbol key', first: { [field]: 1 }, second: { [field]: 2 } },
    { what: 'a nested symbol key', first: { at: [{ [field]: 1 }] }, second: { at: [{ [field]: 2 }] } },
    { what: 'a hidden key', first: hidden(1), second: hidden(2) },
    { what: 'a named key of a list', first: named(1), second: named(2) },
    { what: 'a hole in a list', first: { list: Array(1) }, second: { list: [undefined] } },
  ])('all stay when their originals differ in $what', async ({ first, second }) => {
    const issues = [issue({ source: first }), issue({ source: second })];
    expect((await validate(schema, {}, answer(issues))).verdict).toBe(issues);
  });

  it('are the same when they share an original that cannot be compared', async () => {
    const source = { [field]: 1 };
    const issues = [issue({ source }), issue({ source })];
    expect((await validate(schema, {}, answer(issues))).verdict).toEqual([issues[0]]);
  });

  /** An issue whose original cannot be read. */
  const unreadable = (message: string) =>
    Object.defineProperty(issue({ message }), 'source', {
      enumerable: true,
      get: () => {
        throw new Error('unavailable');
      },
    });
  it.each([
    { what: 'different messages', messages: ['one', 'two'] },
    { what: 'one message', messages: ['one', 'one'] },
  ])('with $what stay when their original cannot be read', async ({ messages }) => {
    let latest: readonly ValidationIssue[] = [];
    const { root, verdict } = await validate(schema, {}, {
      ...answer([]),
      compile: () => () => (latest = messages.map(unreadable)),
    });
    expect(verdict).toBe(latest);
    const again = await dispatchValidate(root);
    expect(again).toBe(latest);
  });

  it.each(['details', 'source'] as const)(
    'are compared in a time that grows with their number when only %s tells them apart',
    async (key) => {
      const count = 200;
      let reads = 0;
      const issues = Array.from({ length: count }, (_, index) =>
        issue({
          [key]: {
            get index() {
              reads++;
              return index;
            },
          },
        }),
      );
      expect((await validate(schema, {}, answer(issues))).verdict).toBe(issues);
      expect(reads).toBeGreaterThan(0);
      expect(reads).toBeLessThanOrEqual(count * 3);
    },
  );
});
