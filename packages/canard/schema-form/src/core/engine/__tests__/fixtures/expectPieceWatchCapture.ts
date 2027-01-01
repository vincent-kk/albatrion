import { expect } from 'vitest';

/**
 * Check an object with a `watch` list on a fragment, which pinned records expect to be refused as an unknown key. Every control on
 * a fragment belongs to the field that holds it.
 * @param actual - Blueprint graph capture of that object
 * @returns Nothing; asserts that the fragment keeps its list, and no diagnostic
 */
export const expectPieceWatchCapture = (actual: unknown): void => {
  expect(actual).not.toHaveProperty('error');
  expect(actual).toMatchObject({
    graph: {
      nodes: [
        {
          kind: 'object',
          strategy: 'branch',
          childEntries: [],
          declarations: [{}, { schema: { controls: { watch: [] } } }],
        },
      ],
    },
    diagnostics: [],
  });
};
