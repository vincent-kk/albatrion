import { describe, expect, it } from 'vitest';

import { hasCompleteExpressionReads } from '../utils/hasCompleteExpressionReads';

describe('hasCompleteExpressionReads', () => {
  it('admits static context member chains and optional chaining', () => {
    for (const source of [
      '@.enabled === true',
      '@["show-list"].layout[0]?.active',
      '@.é === ../limit',
      '@?.["enabled"] && @.flags[0x10]',
      '(@.enabled && /open) || @["!@"] === false',
      '@.flags[true] || @.flags[false] || @.flags[null] || @.flags[undefined]',
      '@.count <= 1 && (@.count << 1) >= 2',
      '../source === "@.notCode" && @.enabled',
    ]) {
      expect(hasCompleteExpressionReads(source), source).toBe(true);
    }
  });

  it('refuses calls, computed or non-literal keys, assignments, increments and ambient names', () => {
    for (const source of [
      '@.decide()',
      '@.decide?.()',
      '@.labels[../name]',
      '@.labels[@.name]',
      '@.labels[1 + 2]',
      '@.labels["a" + "b"]',
      '@.labels[trueish]',
      '@.enabled = true',
      '@.count <<= 1',
      '@.count >>= 1',
      '@.count >>>= 1',
      '@.count += 1',
      '@.count++',
      '--@.count',
      'unbound[0] && @.enabled',
      '/@/',
    ]) {
      expect(hasCompleteExpressionReads(source), source).toBe(false);
    }
  });
});
