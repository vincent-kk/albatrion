import { expect } from 'vitest';

/**
 * Compare the capture of `{oneOf: [{type: 'object'}, {type: 'array'}]}` with the rule that branches of several containers and scalars give
 * the slot all their kinds instead of an error (`buildNodes/DETAIL.md`, BLUEPRINT-048).
 * @param actual - What the case captured.
 */
export function expectMixedBranchesCapture(actual: unknown): void {
  expect(actual).toMatchObject({ diagnostics: [] });
  expect(actual).not.toHaveProperty('error');
  expect(actual).toHaveProperty('graph.nodes.0.schemaType', ['object', 'array']);
}
