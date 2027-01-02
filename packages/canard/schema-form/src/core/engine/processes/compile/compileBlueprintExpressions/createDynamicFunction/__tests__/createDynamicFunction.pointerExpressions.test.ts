import { describe, expect, it } from 'vitest';

import { getPathManager } from '@/schema-form/core/engine/processes/compile/compileBlueprintExpressions/getPathManager';

import { createDynamicFunction } from '../createDynamicFunction';

describe('createDynamicFunction', () => {
  describe('expressions with JSON pointers', () => {
    it('should replace single JSON pointer with dependency reference', () => {
      const pathManager = getPathManager();
      const dynamicFunction = createDynamicFunction(pathManager, 'test', '/name');
      // PathManager stores paths with leading slash for absolute paths
      expect(pathManager.get()).toEqual(['/name']);
      expect(dynamicFunction?.(['Alice'])).toBe('Alice');
    });

    it('should replace multiple JSON pointers with dependency references', () => {
      const pathManager = getPathManager();
      const dynamicFunction = createDynamicFunction(
        pathManager,
        'test',
        '/firstName + " " + /lastName',
      );
      expect(pathManager.get()).toEqual(['/firstName', '/lastName']);
      expect(dynamicFunction?.(['John', 'Doe'])).toBe('John Doe');
    });

    it('should replace nested JSON pointer', () => {
      const pathManager = getPathManager();
      const dynamicFunction = createDynamicFunction(
        pathManager,
        'test',
        '/user/profile/name',
      );
      expect(pathManager.get()).toEqual(['/user/profile/name']);
      expect(dynamicFunction?.(['Alice'])).toBe('Alice');
    });

    it('should handle comparison with JSON pointer', () => {
      const pathManager = getPathManager();
      const dynamicFunction = createDynamicFunction(
        pathManager,
        'test',
        '/status === "active"',
      );
      expect(pathManager.get()).toEqual(['/status']);
      expect(dynamicFunction?.(['active'])).toBe(true);
      expect(dynamicFunction?.(['inactive'])).toBe(false);
    });

    it('should handle logical expression with JSON pointers', () => {
      const pathManager = getPathManager();
      const dynamicFunction = createDynamicFunction(
        pathManager,
        'test',
        '/enabled && /value > 0',
      );
      expect(pathManager.get()).toEqual(['/enabled', '/value']);
      expect(dynamicFunction?.([true, 10])).toBe(true);
      expect(dynamicFunction?.([true, 0])).toBe(false);
      expect(dynamicFunction?.([false, 10])).toBe(false);
    });

    it('should handle relative JSON pointer (..)', () => {
      const pathManager = getPathManager();
      const dynamicFunction = createDynamicFunction(pathManager, 'test', '../sibling');
      expect(pathManager.get()).toEqual(['../sibling']);
      expect(dynamicFunction?.(['siblingValue'])).toBe('siblingValue');
    });

    it('should handle current node reference (.)', () => {
      const pathManager = getPathManager();
      const dynamicFunction = createDynamicFunction(pathManager, 'test', './child');
      expect(pathManager.get()).toEqual(['./child']);
      expect(dynamicFunction?.(['childValue'])).toBe('childValue');
    });

    it('should deduplicate repeated JSON pointers', () => {
      const pathManager = getPathManager();
      const dynamicFunction = createDynamicFunction(pathManager, 'test', '/value + /value');
      expect(pathManager.get()).toEqual(['/value']);
      expect(dynamicFunction?.([5])).toBe(10);
    });
  });
});
