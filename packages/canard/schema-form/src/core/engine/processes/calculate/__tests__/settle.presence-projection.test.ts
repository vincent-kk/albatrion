import { describe, expect, it } from 'vitest';

import { createOverlayScenes } from '@/schema-form/__tests__/fixtures/remountEquivalence/createOverlayScenes';

import type { BlueprintSchema } from '../../../structures/blueprint';
import { dispatchSetValue } from '../../dispatch';
import { getDispatchNode } from './fixtures/getDispatchNode';
import { mountPresenceTree } from './helpers/mountPresenceTree';
import { observePresenceTree } from './helpers/observePresenceTree';

describe('projection presence readers', () => {
  it.each(['gap-overlay-empty', 'gap-overlay-trailing'])(
    '%s updates outside readers and restores them when the overlay exits',
    (id) => {
      const scene = createOverlayScenes().find((scene) => scene.id === id)!;
      const schema = scene.schema as BlueprintSchema;
      const root = mountPresenceTree(schema, scene.initialValue);
      for (const flag of [true, false]) {
        dispatchSetValue(getDispatchNode(root, 'source', 'flag'), flag);
        const observer = getDispatchNode(root, 'observer');
        const state = getDispatchNode(observer, 'state');
        expect(state.isVisible).toBe(!flag);
        expect(state.isReadOnly).toBe(!flag);
        expect(state.isDisabled).toBe(!flag);
        const gate = getDispatchNode(observer, 'gate');
        expect(gate.__childrenByName__?.leaf !== undefined).toBe(!flag);
        const fresh = mountPresenceTree(schema, root.__outputValue__);
        expect(observePresenceTree(observer)).toEqual(
          observePresenceTree(getDispatchNode(fresh, 'observer')),
        );
      }
    },
  );
});
