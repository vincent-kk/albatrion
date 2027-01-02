import { describe, expect, it } from 'vitest';

import { getPathManager } from '@/schema-form/core/engine/processes/compile/compileBlueprintExpressions/getPathManager';

import { createDynamicFunction } from '../createDynamicFunction';

describe('createDynamicFunction', () => {
  describe('simple expressions without JSON pointers', () => {
    it('should execute simple literal expression', () => {
      const pathManager = getPathManager();
      const dynamicFunction = createDynamicFunction(pathManager, 'test', 'true');
      expect(dynamicFunction?.([])).toBe(true);
    });

    it('should execute numeric expression', () => {
      const pathManager = getPathManager();
      const dynamicFunction = createDynamicFunction(pathManager, 'test', '42');
      expect(dynamicFunction?.([])).toBe(42);
    });

    it('should execute string expression', () => {
      const pathManager = getPathManager();
      const dynamicFunction = createDynamicFunction(pathManager, 'test', '"hello"');
      expect(dynamicFunction?.([])).toBe('hello');
    });

    it('should execute array expression', () => {
      const pathManager = getPathManager();
      const dynamicFunction = createDynamicFunction(pathManager, 'test', '[1, 2, 3]');
      expect(dynamicFunction?.([])).toEqual([1, 2, 3]);
    });

    it('should execute object expression', () => {
      const pathManager = getPathManager();
      const dynamicFunction = createDynamicFunction(
        pathManager,
        'test',
        '({ key: "value" })',
      );
      expect(dynamicFunction?.([])).toEqual({ key: 'value' });
    });

    it('should execute arithmetic expression', () => {
      const pathManager = getPathManager();
      const dynamicFunction = createDynamicFunction(pathManager, 'test', '2 + 3 * 4');
      expect(dynamicFunction?.([])).toBe(14);
    });
  });
});
