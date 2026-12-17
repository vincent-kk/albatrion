import { expect, it } from 'vitest';

import { append } from './append';
import { decodeToken } from './decodeToken';

it('addresses a property named * by its percent escape and leaves other names to the tilde escapes', () => {
  expect(append('', '*')).toBe('/%2A');
  expect(append('/rows/0', '*')).toBe('/rows/0/%2A');
  expect(append('', '*x')).toBe('/*x');
  expect(append('', 'a/b~c')).toBe('/a~1b~0c');
});

it('addresses properties named @, . and .. by their percent escapes and leaves longer names alone', () => {
  expect(append('', '@')).toBe('/%40');
  expect(append('/a', '.')).toBe('/a/%2E');
  expect(append('/a/0', '..')).toBe('/a/0/%2E%2E');
  expect(append('', '@x')).toBe('/@x');
  expect(append('', '...')).toBe('/...');
});

it('reads every escaped name back from its token', () => {
  for (const name of ['*', '@', '.', '..', 'a/b~c', '%40x'])
    expect(decodeToken(append('', name).slice(1))).toBe(name);
});
