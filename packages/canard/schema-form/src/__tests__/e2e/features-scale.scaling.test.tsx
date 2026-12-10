import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { findScenarioHandle, playScenario, registerScenarioHandle, scaleFeatureScenarios } from '@aileron/schema-form-scenarios';

import { type JSONSchema } from '@/schema-form';

import { renderForm } from '../renderForm';
import { virtualization } from './fixtures/features-scale.setup';

// jsdom has no IntersectionObserver or idle callback; inert stubs leave every placeholder deferred until a command reveals it.
beforeEach(() => {
  vi.stubGlobal('IntersectionObserver', class { observe() {} unobserve() {} disconnect() {} });
  vi.stubGlobal('requestIdleCallback', () => 0);
  vi.stubGlobal('cancelIdleCallback', () => {});
});
afterEach(() => vi.unstubAllGlobals());

/**
 * Execute one scale feature scenario through the registered screen adapter with the harness validator.
 * Error expectations are partial issue contracts, matched by count and shape as in validation.test.tsx.
 * @param name - Stable scenario name; its description carries stable contract labels.
 * @returns Completion after every step expectation has been checked.
 */
const run = async (name: string) => {
  const scenario = scaleFeatureScenarios.find((item) => item.name === name);
  expect(scenario, name).toBeDefined();
  if (!scenario) throw new Error(`Missing scenario: ${name}`);
  const form = await renderForm(scenario.schema as JSONSchema, { defaultValue: scenario.initialValue, validator: true, virtualization });
  const base = findScenarioHandle(form.container).adapter;
  const unregister = registerScenarioHandle(form.container, form.handle, {
    execute: base.execute,
    settle: base.settle,
    async assert(observation) {
      const { errors, ...rest } = observation;
      await base.assert(rest);
      if (!errors) return;
      await form.validate();
      for (const [path, expected] of Object.entries(errors)) {
        const actual = form.node(path)?.errors;
        expect(actual, `validation issue count at ${path}`).toHaveLength(expected.length);
        expect(actual, `validation issue contract at ${path}`).toMatchObject(expected);
      }
    },
  });
  try {
    await playScenario(scenario, form.container);
  } finally {
    unregister();
    form.unmount();
  }
};

describe('features — scale shared screen runner (TEST-025)', () => {
  it.each([
    'scale.deferred-mount',
    'scale.large-array',
    'scale.expression-cost',
  ])('%s runs its shared steps under virtualization', async (name) => {
    await run(name);
  });
});
