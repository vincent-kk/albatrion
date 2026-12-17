import { describe, expect, it } from 'vitest';

import { getPathManager } from '@/schema-form/core/engine/processes/compile/compileBlueprintExpressions/getPathManager';

import { createDynamicFunction } from '../createDynamicFunction';

describe('createDynamicFunction', () => {
  describe('basic functionality', () => {
    it('should return undefined for non-string expression', () => {
      const pathManager = getPathManager();
      expect(
        createDynamicFunction(pathManager, 'test', undefined),
      ).toBeUndefined();
    });

    it('should return undefined for empty string expression', () => {
      const pathManager = getPathManager();
      expect(createDynamicFunction(pathManager, 'test', '')).toBeUndefined();
    });

    it('should return undefined for whitespace-only expression', () => {
      const pathManager = getPathManager();
      expect(createDynamicFunction(pathManager, 'test', '   ')).toBeUndefined();
    });

    it('should return undefined for semicolon-only expression', () => {
      const pathManager = getPathManager();
      expect(createDynamicFunction(pathManager, 'test', ';')).toBeUndefined();
    });

    it('should create a function for valid expression', () => {
      const pathManager = getPathManager();
      const dynamicFunction = createDynamicFunction(pathManager, 'test', 'true');
      expect(dynamicFunction).toBeInstanceOf(Function);
    });
  });
});
