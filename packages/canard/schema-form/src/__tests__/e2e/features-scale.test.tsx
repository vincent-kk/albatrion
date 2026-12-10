import { act } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { scaleFeatureScenarios } from '@aileron/schema-form-scenarios';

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

describe('features — scale shared screen runner (TEST-025)', () => {

  it('TEST-020 a deferred field is built, read and focused before its placeholder is seen', async () => {
    const scenario = scaleFeatureScenarios.find((item) => item.name === 'scale.deferred-mount')!;
    const form = await renderForm(scenario.schema as JSONSchema, { defaultValue: scenario.initialValue, validator: true, virtualization });
    try {
      expect({ deferred: form.deferred('/f39'), value: form.node('/f39')?.value, eager: form.deferred('/f0') }).toEqual({ deferred: true, value: 'v39', eager: false });
      await act(async () => form.handle.focus('/f39'));
      await form.flush();
      expect({ deferred: form.deferred('/f39'), focused: document.activeElement === form.field('/f39') }).toEqual({ deferred: false, focused: true });
    } finally {
      form.unmount();
    }
  });
});
