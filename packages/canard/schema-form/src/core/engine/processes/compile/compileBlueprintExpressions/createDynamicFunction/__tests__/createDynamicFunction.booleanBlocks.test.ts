import { describe, expect, it } from 'vitest';

import { getPathManager } from '@/schema-form/core/engine/processes/compile/compileBlueprintExpressions/getPathManager';

import { createDynamicFunction } from '../createDynamicFunction';

describe('createDynamicFunction', () => {
  describe('coerceToBoolean = true with block expressions', () => {
    it('should coerce block return value to boolean', () => {
      const pathManager = getPathManager();
      const dynamicFunction = createDynamicFunction(
        pathManager,
        'test',
        '{ return /value; }',
        true,
      );
      expect(dynamicFunction?.(['hello'])).toBe(true);
      expect(dynamicFunction?.([''])).toBe(false);
      expect(dynamicFunction?.([0])).toBe(false);
      expect(dynamicFunction?.([1])).toBe(true);
    });

    it('should convert empty return to false', () => {
      const pathManager = getPathManager();
      const dynamicFunction = createDynamicFunction(
        pathManager,
        'test',
        '{ if (dependencies[0]) return; return true; }',
        true,
      );
      expect(dynamicFunction?.([true])).toBe(false);
      expect(dynamicFunction?.([false])).toBe(true);
    });

    it('should handle multiple returns with coercion', () => {
      const pathManager = getPathManager();
      const dynamicFunction = createDynamicFunction(
        pathManager,
        'test',
        '{ if (dependencies[0] > 100) return dependencies[0]; return 0; }',
        true,
      );
      expect(dynamicFunction?.([150])).toBe(true);
      expect(dynamicFunction?.([50])).toBe(false);
    });

    it('should handle guard clause pattern with coercion', () => {
      const pathManager = getPathManager();
      const dynamicFunction = createDynamicFunction(
        pathManager,
        'test',
        '{ if (!/enabled) return; if (!/value) return; return /value > 10; }',
        true,
      );
      expect(dynamicFunction?.([false, 20])).toBe(false);
      expect(dynamicFunction?.([true, 0])).toBe(false);
      expect(dynamicFunction?.([true, 20])).toBe(true);
      expect(dynamicFunction?.([true, 5])).toBe(false);
    });

    it('should handle visibility check pattern', () => {
      const pathManager = getPathManager();
      const dynamicFunction = createDynamicFunction(
        pathManager,
        'test',
        '{ if (/userType === "admin") return true; if (/credits > 100) return true; return false; }',
        true,
      );
      expect(dynamicFunction?.(['admin', 0])).toBe(true);
      expect(dynamicFunction?.(['user', 200])).toBe(true);
      expect(dynamicFunction?.(['user', 50])).toBe(false);
    });

    it('should handle null check pattern with coercion', () => {
      const pathManager = getPathManager();
      const dynamicFunction = createDynamicFunction(
        pathManager,
        'test',
        '{ if (dependencies[0] == null) return; return dependencies[0].active; }',
        true,
      );
      expect(dynamicFunction?.([null])).toBe(false);
      expect(dynamicFunction?.([{ active: true }])).toBe(true);
      expect(dynamicFunction?.([{ active: false }])).toBe(false);
      expect(dynamicFunction?.([{ active: 'yes' }])).toBe(true);
    });

    it('should handle object return with coercion', () => {
      const pathManager = getPathManager();
      const dynamicFunction = createDynamicFunction(
        pathManager,
        'test',
        '{ return { key: dependencies[0] }; }',
        true,
      );
      expect(dynamicFunction?.(['anything'])).toBe(true);
    });

    it('should handle array return with coercion', () => {
      const pathManager = getPathManager();
      const dynamicFunction = createDynamicFunction(
        pathManager,
        'test',
        '{ return [dependencies[0]]; }',
        true,
      );
      expect(dynamicFunction?.(['anything'])).toBe(true);
    });
  });
});
