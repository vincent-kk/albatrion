import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, it } from 'vitest';

it.each(['docs/agents/skills/common-utils-skill/SKILL.md', 'docs/agents/skills/common-utils-skill/knowledge/semantics.md', 'src/utils/object/equals/equals.ts'])('round-4 cycle guidance: %s', file => {
  const text = readFileSync(resolve(__dirname, '../..', file), 'utf8');
  if (file.endsWith('equals.ts')) {
    expect(text).toContain('Repeated comparison pairs are equal');
  } else {
    expect(text).toContain('RangeError');
    expect(text).toContain('stableEquals');
    expect(text).toContain('Repeated comparison pairs');
  }
  expect(text).not.toMatch(/equals`? (?:overflows|overflows the stack)|Circular references cause stack overflow/);
  expect(text).not.toMatch(/`equals` throws on a repeated active comparison pair/);
});
