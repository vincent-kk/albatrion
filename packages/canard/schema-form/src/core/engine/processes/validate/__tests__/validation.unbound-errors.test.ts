import { plugin as ajv6 } from '@canard/schema-form-ajv6-plugin';
import { plugin as ajv7 } from '@canard/schema-form-ajv7-plugin';
import { plugin as ajv8 } from '@canard/schema-form-ajv8-plugin';
import { plugin as ajv2020 } from '@canard/schema-form-ajv8-plugin/2020';
import { assert, expect, it } from 'vitest';

import { dispatchRemove } from '@/schema-form/core/engine/processes/dispatch';

import { readFieldNodeErrors } from '../utils/read/readFieldNodeErrors';
import { routeValidationIssues } from '../utils/route/routeValidationIssues';
import { runFieldNodeValidation } from '../utils/run/runFieldNodeValidation';
import { createRoutingTree } from './fixtures/createRoutingTree';

const validators = [
  ['AJV 6', ajv6.validator],
  ['AJV 7', ajv7.validator],
  ['AJV 8 draft-07', ajv8.validator],
  ['AJV 8 2020-12', ajv2020.validator],
] as const;

const number = { type: 'number' };

it.each(validators)(
  '%s preserves unbound issue paths and keeps the nearest node’s own errors and the form-wide list',
  async (_, validator) => {
    const root = createRoutingTree({
      jsonSchema: {
        type: 'object',
        properties: {
          pattern: {
            type: 'object',
            minProperties: 2,
            patternProperties: { '^extra': number },
          },
          additional: { type: 'object', additionalProperties: number },
          deep: {
            type: 'object',
            additionalProperties: {
              type: 'object',
              additionalProperties: number,
            },
          },
        },
      },
      defaultValue: {
        pattern: { extra: 'bad' },
        additional: { extra: 'bad' },
        deep: { extra: { inner: 'bad' } },
      },
      validator,
    });
    const pattern = root.__childrenByName__?.pattern;
    const additional = root.__childrenByName__?.additional;
    const deep = root.__childrenByName__?.deep;
    assert.isDefined(pattern);
    assert.isDefined(additional);
    assert.isDefined(deep);

    const issues = await runFieldNodeValidation(root);
    assert.isNotNull(issues);
    expect(issues).toHaveLength(4);
    const own = issues.find(({ keyword }) => keyword === 'minProperties');
    assert.isDefined(own);
    expect(own.dataPath).toBe('/pattern');
    const patternIssue = issues.find(
      ({ dataPath }) => dataPath === '/pattern/extra',
    );
    const additionalIssue = issues.find(
      ({ dataPath }) => dataPath === '/additional/extra',
    );
    const deepIssue = issues.find(
      ({ dataPath }) => dataPath === '/deep/extra/inner',
    );
    assert.isDefined(patternIssue);
    assert.isDefined(additionalIssue);
    assert.isDefined(deepIssue);

    routeValidationIssues([root], [own]);
    const ownErrors = readFieldNodeErrors(pattern);
    routeValidationIssues([root], issues);
    expect(readFieldNodeErrors(pattern)).toBe(ownErrors);
    expect(readFieldNodeErrors(pattern)).toEqual([own]);
    expect(readFieldNodeErrors(additional)).toEqual([]);
    expect(readFieldNodeErrors(deep)).toEqual([]);
    expect(root.runtime.globalErrors).toBe(issues);
    expect(pattern.__childrenByName__?.extra).toBeUndefined();
    expect(additional.__childrenByName__?.extra).toBeUndefined();
    expect(deep.__childrenByName__?.extra).toBeUndefined();

    const patternErrors = pattern.unboundErrors;
    expect
      .soft({
        errors: patternErrors,
        isStable: pattern.unboundErrors === patternErrors,
      })
      .toEqual({ errors: [patternIssue], isStable: true });
    expect.soft(additional.unboundErrors).toEqual([additionalIssue]);
    expect.soft(deep.unboundErrors).toEqual([deepIssue]);
    expect.soft(root.unboundErrors).toEqual([]);
  },
);

it('keeps a held validator issue aligned with a surviving array item', () => {
  const root = createRoutingTree({
    jsonSchema: {
      type: 'array',
      items: { type: 'object', properties: {} },
    },
    defaultValue: [{}, {}],
  });
  const survivor = root.children?.[1];
  assert.isDefined(survivor);
  const initial = { dataPath: '/1/extra', message: 'unbound' };
  routeValidationIssues([root], [initial]);
  expect(survivor.unboundErrors).toEqual([initial]);
  dispatchRemove(root, 0);
  expect(root.children?.[0]).toBe(survivor);
  expect(survivor.unboundErrors).toEqual([
    { ...initial, dataPath: '/0/extra' },
  ]);
  expect(root.runtime.globalErrors).toEqual(survivor.unboundErrors);
});

it.each(validators)(
  '%s keeps missing fields from an unselected branch and an untaken then out of every unbound issue list',
  async (_, validator) => {
    const root = createRoutingTree({
      jsonSchema: {
        type: 'object',
        properties: {
          branch: {
            type: 'object',
            controls: { discriminator: 'kind' },
            oneOf: [
              {
                properties: {
                  kind: { const: 'selected' },
                  value: { type: 'string', minLength: 3 },
                },
              },
              {
                properties: { kind: { const: 'other' }, missing: number },
                required: ['missing'],
              },
            ],
          },
          conditional: {
            type: 'object',
            properties: { enabled: { type: 'boolean' } },
            if: {
              properties: { enabled: { const: true } },
              required: ['enabled'],
            },
            then: { properties: { missing: number } },
            required: ['missing'],
          },
        },
      },
      defaultValue: {
        branch: { kind: 'selected', value: 'x' },
        conditional: { enabled: false },
      },
      validator,
    });
    expect(
      root.__childrenByName__?.branch.__childrenByName__?.missing,
    ).toBeUndefined();
    expect(
      root.__childrenByName__?.conditional.__childrenByName__?.missing,
    ).toBeUndefined();
    const issues = await runFieldNodeValidation(root);
    assert.isNotNull(issues);
    expect(issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          dataPath: '/branch/missing',
          keyword: 'required',
          schemaPath: '#/properties/branch/oneOf/1/required',
        }),
        expect.objectContaining({
          dataPath: '/conditional/missing',
          keyword: 'required',
          schemaPath: '#/properties/conditional/required',
        }),
      ]),
    );

    routeValidationIssues([root], issues);
    const nodes = [root];
    for (const node of nodes) nodes.push(...(node.children ?? []));
    expect(nodes.map((node) => node.unboundErrors)).toEqual(
      nodes.map(() => []),
    );
  },
);

it.each(validators)(
  '%s keeps a terminal descendant issue in the terminal’s own errors and reuses empty lists',
  async (_, validator) => {
    const root = createRoutingTree({
      jsonSchema: {
        type: 'object',
        properties: {
          terminal: {
            type: 'object',
            options: { terminal: true },
            properties: { inner: number },
          },
        },
      },
      defaultValue: { terminal: { inner: 'bad' } },
      validator,
    });
    const terminal = root.__childrenByName__?.terminal;
    assert.isDefined(terminal);
    const issues = await runFieldNodeValidation(root);
    assert.isNotNull(issues);
    expect(issues).toEqual([
      expect.objectContaining({ dataPath: '/terminal/inner', keyword: 'type' }),
    ]);

    routeValidationIssues([root], issues);
    expect(readFieldNodeErrors(terminal)).toEqual(issues);
    const empty = root.unboundErrors;
    expect
      .soft({ errors: empty, isStable: root.unboundErrors === empty })
      .toEqual({ errors: [], isStable: true });
    expect.soft(terminal.unboundErrors).toEqual([]);
  },
);

it('uses the first missing token and checks canonical array indices', () => {
  const root = createRoutingTree({
    jsonSchema: {
      type: 'object',
      properties: {
        a: {
          type: 'object',
          controls: { active: false },
          properties: { ok: { type: 'string' } },
        },
        arr: { type: 'array', items: number },
      },
    },
    defaultValue: { arr: [] },
  });
  const arrayNode = root.__childrenByName__?.arr;
  assert.isDefined(arrayNode);
  const issues = [
    { dataPath: '/a/extra', message: 'below an absent field' },
    { dataPath: '/arr/0', message: 'absent item' },
    { dataPath: '/arr/foo', message: 'not an index', rejectedKey: 'foo' },
    { dataPath: '/arr/-1', message: 'negative' },
  ];
  routeValidationIssues([root], issues);
  expect(root.runtime.globalErrors).toBe(issues);
  expect(root.unboundErrors).toEqual([]);
  expect(arrayNode.unboundErrors).toEqual(issues.slice(2));
  expect(readFieldNodeErrors(arrayNode)).toEqual([]);
});

it('changes a unbound issue list only when its owner is within the validation scope', () => {
  const root = createRoutingTree({
    jsonSchema: {
      type: 'object',
      properties: { arr: { type: 'array', items: number }, sibling: number },
    },
    defaultValue: { arr: [], sibling: 1 },
  });
  const arrayNode = root.__childrenByName__?.arr;
  const sibling = root.__childrenByName__?.sibling;
  assert.isDefined(arrayNode);
  assert.isDefined(sibling);
  const issue = { dataPath: '/arr/unknown', message: 'unbound' };
  routeValidationIssues([arrayNode], [issue]);
  const delivered = arrayNode.unboundErrors;
  expect(delivered).toEqual([issue]);
  routeValidationIssues([sibling], []);
  expect(arrayNode.unboundErrors).toBe(delivered);
  routeValidationIssues([arrayNode], []);
  expect(arrayNode.unboundErrors).toBe(root.unboundErrors);
});

it.each(validators)(
  '%s shows the required issue under oneOf inside additionalProperties',
  async (_, validator) => {
    const root = createRoutingTree({
      jsonSchema: {
        type: 'object',
        properties: {
          host: {
            type: 'object',
            additionalProperties: {
              oneOf: [
                { properties: { k: { const: 'a' } }, required: ['on'] },
                {
                  properties: { k: { const: 'b' }, off: number },
                  required: ['k', 'off'],
                },
              ],
            },
          },
        },
      },
      defaultValue: { host: { dyn: { k: 'a' } } },
      validator,
    });
    const host = root.__childrenByName__?.host;
    assert.isDefined(host);
    const issues = await runFieldNodeValidation(root);
    assert.isNotNull(issues);
    const required = issues.find(
      (issue) =>
        issue.dataPath === '/host/dyn/off' && issue.keyword === 'required',
    );
    assert.isDefined(required);
    routeValidationIssues([root], issues);
    expect(host.unboundErrors).toContain(required);
  },
);
