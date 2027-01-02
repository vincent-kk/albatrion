import { blueprint } from '@/schema-form/core';
import { fieldNodeFactory } from '@/schema-form/core/surface/utils/fieldNodeFactory';

/** Create a real engine node without mounting it. */
export const createHookNode = () =>
  fieldNodeFactory(blueprint({ type: 'string' }), {
    diagnostics: { status: 'stable' },
    loadSnapshot: undefined,
  });
