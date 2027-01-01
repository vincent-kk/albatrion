import { afterEach, expect, it, vi } from 'vitest';

import type { AuthoredSchema } from '@/schema-form/core/engine/foundations/types/jsonSchema';

import { blueprint } from '../../compile';
import * as capabilities from '../utils/nodeTypes/readStrategyCapability';

afterEach(() => vi.restoreAllMocks());

/** An object that k conditional pieces declare again, each with a type of its own. */
const declareAgain = (pieces: number) =>
  ({
    type: 'object',
    properties: { p: { type: ['object', 'null'], properties: {} } },
    allOf: Array.from({ length: pieces }, (_, index) => ({
      controls: { active: `@.isOpen(${index})` },
      properties: { p: { type: 'object', properties: {} } },
    })),
  }) as AuthoredSchema;

it('proves what a type can publish once for all declarations of an address', () => {
  const proven = vi.spyOn(capabilities, 'readStrategyCapability');
  const [two, eight] = [2, 8].map((pieces) => {
    proven.mockClear();
    const nodes = blueprint(declareAgain(pieces)).nodes;
    const node = nodes.find(({ path }) => path === '/p')!;
    expect(node.declarationRows?.size).toBe(pieces);
    return proven.mock.calls.length;
  });
  expect(eight).toBe(two);
});
