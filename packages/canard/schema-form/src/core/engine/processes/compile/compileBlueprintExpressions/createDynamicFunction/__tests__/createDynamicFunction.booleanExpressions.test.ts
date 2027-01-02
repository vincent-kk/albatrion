import { describe, expect, it } from 'vitest';

import { getPathManager } from '@/schema-form/core/engine/processes/compile/compileBlueprintExpressions/getPathManager';

import { createDynamicFunction } from '../createDynamicFunction';

describe('createDynamicFunction', () => {
  describe('coerceToBoolean = true with simple expressions', () => {
    it('should coerce truthy value to true', () => {
      const pathManager = getPathManager();
      const dynamicFunction = createDynamicFunction(pathManager, 'test', '"hello"', true);
      expect(dynamicFunction?.([])).toBe(true);
    });

    it('should coerce falsy value to false', () => {
      const pathManager = getPathManager();
      const dynamicFunction = createDynamicFunction(pathManager, 'test', '""', true);
      expect(dynamicFunction?.([])).toBe(false);
    });

    it('should coerce number to boolean', () => {
      const pathManager = getPathManager();
      const dynamicFunction = createDynamicFunction(pathManager, 'test', '/value', true);
      expect(dynamicFunction?.([42])).toBe(true);
      expect(dynamicFunction?.([0])).toBe(false);
      expect(dynamicFunction?.([-1])).toBe(true);
    });

    it('should coerce null/undefined to false', () => {
      const pathManager = getPathManager();
      const dynamicFunction = createDynamicFunction(pathManager, 'test', '/value', true);
      expect(dynamicFunction?.([null])).toBe(false);
      expect(dynamicFunction?.([undefined])).toBe(false);
    });

    it('should coerce object to true', () => {
      const pathManager = getPathManager();
      const dynamicFunction = createDynamicFunction(pathManager, 'test', '/value', true);
      expect(dynamicFunction?.([{}])).toBe(true);
      expect(dynamicFunction?.([[]])).toBe(true);
    });

    it('should coerce comparison result to boolean', () => {
      const pathManager = getPathManager();
      const dynamicFunction = createDynamicFunction(
        pathManager,
        'test',
        '/status === "active"',
        true,
      );
      expect(dynamicFunction?.(['active'])).toBe(true);
      expect(dynamicFunction?.(['inactive'])).toBe(false);
    });

    it('should coerce logical expression to boolean', () => {
      const pathManager = getPathManager();
      const dynamicFunction = createDynamicFunction(pathManager, 'test', '/a && /b', true);
      expect(dynamicFunction?.([true, true])).toBe(true);
      expect(dynamicFunction?.([true, false])).toBe(false);
      expect(dynamicFunction?.([false, true])).toBe(false);
    });
  });
});
