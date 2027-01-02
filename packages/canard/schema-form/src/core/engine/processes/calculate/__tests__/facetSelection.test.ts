import { expect, test } from 'vitest';

// @ts-expect-error The original JavaScript corpus has no TypeScript declaration.
import { corpus } from '../../../__tests__/fixtures/generatorSchemaCorpus.mjs';
import { selectFacetDeclarations } from '../../../structures/blueprint';
import type { BlueprintSchema } from '../../../structures/blueprint';
import { blueprint } from '../../compile';
import { buildGraphInput } from '../processes/prepare/utils/buildGraphInput';
import { selectFacets } from '../processes/prepare/utils/compileGraph/utils/selectFacets';
import type { ContributionInput, EdgeInput } from '../structures/contract/types/graphInput';
import { readOwnDeclarations } from '../structures/contract/utils/declarations/readOwnDeclarations';

/** Tell a declaration of the field from what another field or a group addresses to it. */
const isOwn = ({ host }: ContributionInput): boolean => host.climbSteps === 0;

/** Forms whose fields receive controls from other declarations, group elements, several shapes and lifted tags. */
const AUTHORED: readonly BlueprintSchema[] = [
  {
    type: 'object',
    properties: { k: { type: 'string' }, a: { type: 'string' }, b: { type: 'number' } },
    oneOf: [
      { properties: { a: { minLength: 2 }, c: { type: 'string' } }, controls: { active: './k === "x"' } },
      { properties: { a: { type: ['string', 'null'] }, c: { type: 'number' } }, controls: { active: './k === "y"' } },
    ],
    anyOf: [{ properties: { b: { minimum: 1 }, d: { type: 'string' } } }, { properties: { b: { maximum: 9 }, d: { type: 'string', minLength: 1 } } }],
    controls: { fields: [{ targets: ['a', 'b'], controls: { readOnly: true } }] },
    options: { virtual: { g: { fields: ['a', 'b'], controls: { default: ['s', 1] } } } },
  },
  {
    type: 'object',
    oneOf: [
      { properties: { kind: { const: 'x' }, a: { type: 'string' } } },
      { properties: { kind: { const: 'y' }, b: { type: 'number' } } },
    ],
    anyOf: [{ properties: { kind: { type: 'string', minLength: 1 } } }],
    controls: { discriminator: 'kind' },
  },
  {
    type: 'array',
    prefixItems: [{ type: 'string' }],
    items: { type: 'object', properties: { a: { type: 'string' } } },
    allOf: [{ prefixItems: [{ minLength: 1 }], items: { properties: { a: { maxLength: 3 } } }, controls: { readOnly: true } }],
  },
];

/**
 * List the edges within a few levels of a root, each once.
 * @param root - The root edge of one graph input.
 * @returns The edges, parents first.
 */
function listEdges(root: EdgeInput): EdgeInput[] {
  const edges = new Map<EdgeInput, number>([[root, 0]]);
  for (const [edge, depth] of edges) {
    if (depth === 4) continue;
    const { properties, prefix, items = [] } = edge.layout();
    for (const child of [...properties, ...prefix.flat(), ...items]) if (!edges.has(child)) edges.set(child, depth + 1);
  }
  return [...edges.keys()];
}

/**
 * List every selection of up to eight contributions; a longer list gives itself and each list without one member.
 * @param contributions - An edge's contributions in total order.
 * @returns The selections, each in total order.
 */
function listSelections(contributions: readonly ContributionInput[]): (readonly ContributionInput[])[] {
  if (contributions.length > 8)
    return [contributions, ...contributions.map((_, left) => contributions.filter((_, index) => index !== left))];
  return Array.from({ length: 2 ** contributions.length }, (_, mask) => contributions.filter((_, index) => mask & (1 << index)));
}

test('the calculator selects the facets the blueprint rule selects among the own declarations', () => {
  let addressed = 0;
  let competing = 0;
  let lifted = 0;
  let unstated = 0;
  for (const schema of [...AUTHORED, ...corpus.map(({ root }: { root: BlueprintSchema }) => root)])
    for (const { contributions, name } of listEdges(buildGraphInput(blueprint(schema)).root))
      for (const selection of listSelections(contributions)) {
        const own = readOwnDeclarations(selection);
        const expected = selectFacetDeclarations(own);
        const facets = selectFacets(selection);
        expect(facets.filter(isOwn).map(({ authored }) => authored.declaration), String(name)).toEqual(expected);
        // What the field around it addresses to the field supplies as well, and an element of a group does not.
        expect(facets.filter((facet) => !isOwn(facet)), String(name)).toEqual(
          selection.filter((each) => !isOwn(each) && !each.isGroupElement),
        );
        if (own.length < selection.length) addressed++;
        if (expected.length < own.length) competing++;
        if (own.some(({ isAdmissionOnly }) => isAdmissionOnly)) lifted++;
        if (own.some(({ isUnstatedTag }) => isUnstatedTag)) unstated++;
      }
  expect(addressed).toBeGreaterThan(0);
  expect(competing).toBeGreaterThan(0);
  expect(lifted).toBeGreaterThan(0);
  expect(unstated).toBeGreaterThan(0);
});
