import { expect, it } from 'vitest';

import { append } from './append';

it('addresses a property named * by its percent escape and leaves other names to the tilde escapes', () => {
  expect(append('', '*')).toBe('/%2A');
  expect(append('/rows/0', '*')).toBe('/rows/0/%2A');
  expect(append('', '*x')).toBe('/*x');
  expect(append('', 'a/b~c')).toBe('/a~1b~0c');
});
