import { packageRoot } from '../paths.mjs';
import { strict as assert } from 'node:assert';

const file = '/src/core/engine/processes/compile/compileBlueprintExpressions/utils/hasCompleteExpressionReads.ts';
const { hasCompleteExpressionReads } = await import(packageRoot + file);

for (const source of [
  '@.enabled === true',
  '@["show-list"].layout[0]?.active',
  '@.é === ../limit',
  '@?.["enabled"] && @.flags[0x10]',
  '(@.enabled && /open) || @["!@"] === false',
]) assert.equal(hasCompleteExpressionReads(source), true, source);

for (const source of [
  '@.decide()',
  '@.decide?.()',
  '@.labels[../name]',
  '@.labels[@.name]',
  '@.labels[1 + 2]',
  '@.labels["a" + "b"]',
  '@.enabled = true',
  '@.count <<= 1',
  '@.count++',
  'unbound[0] && @.enabled',
]) assert.equal(hasCompleteExpressionReads(source), false, source);

console.log('Static context reads admitted; calls, computed keys, ambient names and assignments refused.');
