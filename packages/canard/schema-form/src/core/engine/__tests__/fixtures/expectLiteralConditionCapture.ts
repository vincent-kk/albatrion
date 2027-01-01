import { expect } from 'vitest';

/**
 * Check a root whose only branch states `active: true`, where pinned records expect that the type is refused as unknown. The
 * literal is no condition, so the branch gives the root its type as it does without it.
 * @param actual - Blueprint graph capture of that root
 * @returns Nothing; asserts an object and no diagnostic
 */
export const expectLiteralConditionCapture = (actual: unknown): void => {
  expect(actual).not.toHaveProperty('error');
  expect(actual).toMatchObject({
    graph: { nodes: [{ kind: 'object', strategy: 'branch', childEntries: [] }] },
    diagnostics: [],
  });
};
