import { describe, expect, it } from 'vitest';

import { cacheWeakMapFactory } from '../cacheWeakMapFactory';

describe('weakMapCacheFactory', () => {
  it('should create a new WeakMap cache with default value', () => {
    const cache = cacheWeakMapFactory();
    expect(cache.getCache()).toBeInstanceOf(WeakMap);
  });

  it('should use provided WeakMap as cache', () => {
    const weakMap = new WeakMap();
    const cache = cacheWeakMapFactory(weakMap);
    expect(cache.getCache()).toBe(weakMap);
  });

  it('should handle basic WeakMap operations', () => {
    const cache = cacheWeakMapFactory();
    const key = {};
    const value = 'test';

    expect(cache.has(key)).toBe(false);
    cache.set(key, value);
    expect(cache.has(key)).toBe(true);
    expect(cache.get(key)).toBe(value);
    expect(cache.delete(key)).toBe(true);
    expect(cache.has(key)).toBe(false);
  });
});
