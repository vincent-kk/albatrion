import { describe, expect, it } from 'vitest';

import { getPathManager } from '@/schema-form/core/engine/processes/compile/compileBlueprintExpressions/getPathManager';

import { createDynamicFunction } from '../createDynamicFunction';

describe('createDynamicFunction', () => {
  describe('real-world computed property patterns', () => {
    describe('visibility (visible) patterns', () => {
      it('should evaluate simple visibility condition', () => {
        const pathManager = getPathManager();
        const dynamicFunction = createDynamicFunction(
          pathManager,
          'visible',
          '/category === "premium"',
          true,
        );
        expect(dynamicFunction?.(['premium'])).toBe(true);
        expect(dynamicFunction?.(['basic'])).toBe(false);
      });

      it('should evaluate compound visibility condition', () => {
        const pathManager = getPathManager();
        const dynamicFunction = createDynamicFunction(
          pathManager,
          'visible',
          '/isLoggedIn && /userLevel >= 5',
          true,
        );
        expect(dynamicFunction?.([true, 10])).toBe(true);
        expect(dynamicFunction?.([true, 3])).toBe(false);
        expect(dynamicFunction?.([false, 10])).toBe(false);
      });

      it('should evaluate array-based visibility', () => {
        const pathManager = getPathManager();
        const dynamicFunction = createDynamicFunction(
          pathManager,
          'visible',
          'dependencies[0].length > 0',
          true,
        );
        expect(dynamicFunction?.([{ length: 5 }])).toBe(true);
        expect(dynamicFunction?.([{ length: 0 }])).toBe(false);
      });
    });

    describe('active patterns', () => {
      it('should evaluate active state', () => {
        const pathManager = getPathManager();
        const dynamicFunction = createDynamicFunction(
          pathManager,
          'active',
          '/status !== "archived"',
          true,
        );
        expect(dynamicFunction?.(['active'])).toBe(true);
        expect(dynamicFunction?.(['archived'])).toBe(false);
      });
    });

    describe('readOnly patterns', () => {
      it('should evaluate readOnly state', () => {
        const pathManager = getPathManager();
        const dynamicFunction = createDynamicFunction(
          pathManager,
          'readOnly',
          '/locked === true',
          true,
        );
        expect(dynamicFunction?.([true])).toBe(true);
        expect(dynamicFunction?.([false])).toBe(false);
      });

      it('should evaluate complex readOnly condition', () => {
        const pathManager = getPathManager();
        const dynamicFunction = createDynamicFunction(
          pathManager,
          'readOnly',
          '{ if (/status === "approved") return true; if (/role !== "admin") return true; return false; }',
          true,
        );
        expect(dynamicFunction?.(['approved', 'user'])).toBe(true);
        expect(dynamicFunction?.(['pending', 'user'])).toBe(true);
        expect(dynamicFunction?.(['pending', 'admin'])).toBe(false);
      });
    });

    describe('disabled patterns', () => {
      it('should evaluate disabled state', () => {
        const pathManager = getPathManager();
        const dynamicFunction = createDynamicFunction(
          pathManager,
          'disabled',
          '/isProcessing || /isSubmitted',
          true,
        );
        expect(dynamicFunction?.([true, false])).toBe(true);
        expect(dynamicFunction?.([false, true])).toBe(true);
        expect(dynamicFunction?.([false, false])).toBe(false);
      });
    });

    describe('derived value patterns', () => {
      it('should calculate derived value from multiple fields', () => {
        const pathManager = getPathManager();
        const dynamicFunction = createDynamicFunction(
          pathManager,
          'derivedValue',
          '/price * /quantity * (1 - /discount / 100)',
        );
        expect(dynamicFunction?.([100, 2, 10])).toBe(180);
      });

      it('should calculate derived string value', () => {
        const pathManager = getPathManager();
        const dynamicFunction = createDynamicFunction(
          pathManager,
          'derivedValue',
          '/firstName + " " + /lastName',
        );
        expect(dynamicFunction?.(['John', 'Doe'])).toBe('John Doe');
      });

      it('should handle complex block-based derivation', () => {
        const pathManager = getPathManager();
        const dynamicFunction = createDynamicFunction(
          pathManager,
          'derivedValue',
          `{
            const items = /items;
            if (!items || items.length === 0) return 0;
            return items.reduce((sum, item) => sum + item.price, 0);
          }`,
        );
        expect(dynamicFunction?.([[{ price: 10 }, { price: 20 }, { price: 30 }]])).toBe(60);
        expect(dynamicFunction?.([[]])).toBe(0);
        expect(dynamicFunction?.([null])).toBe(0);
      });
    });

    describe('conditional schema (&if) patterns', () => {
      it('should evaluate oneOf condition', () => {
        const pathManager = getPathManager();
        const dynamicFunction = createDynamicFunction(
          pathManager,
          '&if',
          "./type === 'premium'",
          true,
        );
        expect(dynamicFunction?.(['premium'])).toBe(true);
        expect(dynamicFunction?.(['basic'])).toBe(false);
      });

      it('should evaluate complex oneOf condition', () => {
        const pathManager = getPathManager();
        const dynamicFunction = createDynamicFunction(
          pathManager,
          '&if',
          "{ if (./category === 'subscription') return ./plan !== 'free'; return false; }",
          true,
        );
        expect(dynamicFunction?.(['subscription', 'premium'])).toBe(true);
        expect(dynamicFunction?.(['subscription', 'free'])).toBe(false);
        expect(dynamicFunction?.(['one-time', 'premium'])).toBe(false);
      });
    });
  });
});
