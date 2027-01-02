import { describe, expect, it, vi } from 'vitest';

import type {
  BlueprintSchema,
} from '@/schema-form/core/engine/structures/blueprint';
import { blueprint } from '@/schema-form/core/engine/processes/compile';
import type { FieldNodeRuntime } from '@/schema-form/core/engine/structures/record';
import { FieldNodeState } from '@/schema-form/core/engine/foundations/types/state';
import { PathKeyedSet } from '@/schema-form/core/engine/foundations/utils/pathIndex/PathKeyedSet';
import { setContext } from '@/schema-form/core/surface';
import { fieldNodeFactory } from '@/schema-form/core/surface/utils/fieldNodeFactory';

/** Build one runtime tree with the already merged binding context. */
const createContextTree = (
  schema: BlueprintSchema,
  context: Readonly<Record<string, unknown>> = {},
) =>
  fieldNodeFactory(blueprint(schema), {
    context,
    diagnostics: { status: 'stable' },
    loadSnapshot: undefined,

    misfitPaths: new PathKeyedSet(),
  });

// filid:contract settle-context
describe('context change settlement', () => {
  it('28C-03 setContext recalculates gates, derived values, and interaction resets', () => {
    const root = createContextTree(
      {
        type: 'object',
        properties: {
          shown: { type: 'string', controls: { active: '@.show' } },
          derived: { type: 'string', controls: { derived: '@.label' } },
          departing: {
            type: 'string',
            controls: { active: '@.clear !== true' },
          },
          reset: { type: 'string', controls: { resetInteraction: '@.reset' } },
        },
      },
      { show: false, label: 'old', clear: false, reset: false },
    );
    root.setValue({ shown: 'visible', departing: 'keep', reset: 'keep' });
    const reset = root.find('/reset');
    expect(reset).not.toBeNull();
    if (!reset) return;
    Reflect.set(reset, 'state', {
      [FieldNodeState.Edited]: true,
      [FieldNodeState.Touched]: true,
    });

    setContext(root, { show: true, label: 'new', clear: true, reset: true });

    expect(root.find('/shown')?.isActive).toBe(true);
    expect(root.find('/derived')?.value).toBe('new');
    expect(root.find('/departing')).toBeNull();
    expect(Reflect.get(reset, 'state')[FieldNodeState.Edited]).toBe(false);
    expect(Reflect.get(reset, 'state')[FieldNodeState.Touched]).toBe(false);
    setContext(root, { show: true, label: 'new', clear: false, reset: true });
    expect(root.find('/departing')).not.toBeNull();
    expect(root.find('/departing')?.value).toBe('keep');
  });

  it('28C-03 inject no fire when only context changes', () => {
    const inject = vi.fn(() => ({ '../target': 'injected' }));
    const root = createContextTree(
      {
        type: 'object',
        properties: {
          source: { type: 'string', controls: { inject: inject } },
          target: { type: 'string' },
          reader: { type: 'string', controls: { derived: '@.label' } },
        },
      },
      { label: 'old' },
    );
    root.setValue({ source: 'A' });
    const calls = inject.mock.calls.length;
    setContext(root, { label: 'new' });
    expect(inject).toHaveBeenCalledTimes(calls);
    expect(root.find('/target')?.value).toBe('injected');
    expect(root.find('/reader')?.value).toBe('new');
  });

  it('28C-08 deep-equal no settle retains revision and node.context reference', () => {
    const original = { nested: { label: 'same' } };
    const root = createContextTree({ type: 'string' }, original);
    root.setValue('value');
    const runtime: FieldNodeRuntime<unknown> = Reflect.get(root, 'runtime');
    const revision = Reflect.get(root, '__revisionLedger__');
    setContext(root, original);
    setContext(root, { nested: { label: 'same' } });
    expect(runtime.context).toBe(original);
    expect(root.context).toBe(original);
    expect(Reflect.get(root, '__revisionLedger__')).toBe(revision);
  });

  it('SETTLE-043 fields derived watches the context of its live target kind', () => {
    const root = createContextTree(
      {
        type: 'object',
        controls: {
          fields: [{ targets: ['target'], controls: { derived: './source' } }],
        },
        properties: {
          source: { type: 'number' },
          target: { type: 'number', controls: { watch: ['@'] } },
        },
      },
      { version: 1 },
    );
    root.setValue({ source: 10 });
    root.find('/target')?.setValue(99);
    expect(root.find('/target')?.value).toBe(99);

    setContext(root, { version: 2 });
    expect(root.find('/target')?.value).toBe(10);
  });
});
