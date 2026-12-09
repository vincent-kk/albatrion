import { expect, it, vi } from 'vitest';

import { collectDefaultDependencies } from '../utils/view/collectDefaultDependencies';

it('leaves equations unread when no default can wait for another place', () => {
  const readEquations = vi.fn(() => []);
  const graph = {
    get equations() { return readEquations(); },
    edges: [],
    trimmed: [],
  };
  expect(collectDefaultDependencies(graph, [], new Set())).toEqual([]);
  expect(readEquations).not.toHaveBeenCalled();
});
