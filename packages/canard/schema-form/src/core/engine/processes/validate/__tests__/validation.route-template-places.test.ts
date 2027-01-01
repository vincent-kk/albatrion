import { describe, expect, it } from 'vitest';

import type { AuthoredSchema } from '../../../foundations/types/jsonSchema';
import { buildGraphInput } from '../../calculate/processes/prepare/utils/buildGraphInput';
import { compileGraph } from '../../calculate/processes/prepare/utils/compileGraph';
import { blueprint } from '../../compile';
import { prepareDeclarationEvidence } from '../utils/route/createUnionBranchActivity/prepareDeclarationEvidence';
import { observeRouting } from './fixtures/routeOracle/observeRouting';
import { routeOracleValidators } from './fixtures/routeOracle/routeOracleValidators';

const string = { type: 'string' };
const node = { $ref: '#/$defs/node' };
const when = (active: string, schema: object = {}) => ({
  ...schema,
  controls: { active },
});
/** The tag picks one rule for a field of the object, here beside a reference to the definition. */
const extended = {
  ...node,
  controls: { discriminator: 'kind' },
  oneOf: [
    {
      properties: { kind: { const: 'x' }, extra: { ...string, minLength: 4 } },
    },
    {
      properties: { kind: { const: 'y' }, extra: { ...string, pattern: '^z' } },
    },
  ],
};

/** A form whose definition picks a rule and the name of its child by `kind`. */
const createForm = (
  properties: object,
  child: object = node,
  more: object = {},
): AuthoredSchema => {
  const schema: object = {
    type: 'object',
    properties: { a: string, b: string, ...properties },
    ...more,
    $defs: {
      node: {
        type: ['object', 'null'],
        controls: { discriminator: 'kind' },
        properties: { kind: string, value: string },
        oneOf: [
          {
            properties: {
              kind: { const: 'x' },
              value: { ...string, minLength: 3 },
              next: child,
            },
          },
          {
            properties: {
              kind: { const: 'y' },
              value: { ...string, pattern: '^y' },
              other: child,
            },
          },
        ],
      },
    },
  };
  return schema as AuthoredSchema;
};

/** Objects in each other, `x` and `y` by turns, that all break the rule of their kind. */
const nest = (first: 'x' | 'y', levels = 4): object | null =>
  levels === 0
    ? null
    : {
        kind: first,
        value: 'a',
        extra: 'b',
        [first === 'x' ? 'next' : 'other']: nest(
          first === 'x' ? 'y' : 'x',
          levels - 1,
        ),
      };

const pieces = {
  allOf: [
    when("./a === '1'", { properties: { u: node } }),
    when("./b === '1'", { properties: { u: node } }),
    when("./a !== '1'", { properties: { w: node } }),
  ],
};
const conditional = {
  u: when("../a === '1'", node),
  w: when("../b === '1'", node),
};

/** Places that share a template keep the branches apart that each level of theirs picked. */
describe.each(
  routeOracleValidators.filter(
    ({ name }) => name === 'ajv6' || name === 'ajv8',
  ),
)('with $name', (config) => {
  it.each<[string, AuthoredSchema, object]>([
    [
      'two places with a condition each',
      createForm(conditional),
      { a: '1', b: '1', u: nest('x'), w: nest('y') },
    ],
    [
      'two places of which one is hidden',
      createForm(conditional),
      { a: '1', b: '2', u: nest('x'), w: nest('y') },
    ],
    [
      'two pieces that give one place',
      createForm({}, node, pieces),
      { a: '1', b: '1', u: nest('x') },
    ],
    [
      'two pieces of which one applies',
      createForm({}, node, pieces),
      { a: '2', b: '1', u: nest('x'), w: nest('y') },
    ],
    [
      'two places whose recursion states branches of its own',
      createForm({ u: when("../a === '1'", node), w: extended }, extended),
      { a: '1', u: nest('x'), w: nest('y') },
    ],
  ])(
    'shows the errors of the picked branches at %s',
    async (_, schema, value) => {
      const { truth, shown } = await observeRouting(schema, value, config);
      expect(truth.length).toBeGreaterThan(4);
      expect(shown).toEqual(truth);
    },
  );
});

it('keeps the evidence of a declaration that a shared template takes over with answers', () => {
  const form = blueprint(createForm(conditional, extended));
  const before = prepareDeclarationEvidence(form);
  const made = form.nodes.length;
  expect(typeof compileGraph(buildGraphInput(form))).not.toBe('string');
  // Compiling binds the roots of the templates again, so the blueprint holds copies with the ids of the originals.
  expect(form.nodes.length).toBeGreaterThan(made);
  const after = prepareDeclarationEvidence(form);
  expect(before.size).toBeGreaterThan(0);
  for (const [id, bindings] of before) expect(after.get(id)).toEqual(bindings);
});
