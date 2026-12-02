import { createFlatSchema } from './createFlatSchema';
import { createFlatValue } from './createFlatValue';
import { createLeafWrite } from './createLeafWrite';
import { createLoad } from './createLoad';
import { createSubtreeReset } from './createSubtreeReset';
import { requireNode } from './requireNode';
import type { Scenario } from './types';

/** The target-order workloads shared by source counting and frozen-bundle timing. */
export const scenarios = {
  'leaf-write': createLeafWrite,
  /** n supplied leaves; the same n inputs change in one root write. */
  'object-write': (size: number): Scenario => {
    const replacement = createFlatValue(size, 1);
    return {
      schema: createFlatSchema(size),
      initialValue: createFlatValue(size, 0),
      prepare: (root) => () => root.setValue(replacement),
    };
  },
  load: createLoad,
  /** n live leaves each claim one default; depth and payload size stay fixed. */
  'load-defaults': (size: number): Scenario => ({
    schema: createFlatSchema(size, { type: 'number', default: 1 }),
    initialValue: {},
  }),
  /** a items shift one position; item shape and the inserted value stay fixed. */
  'array-front-insert': (size: number): Scenario => ({
    schema: { type: 'array', items: { type: 'number' } },
    initialValue: Array.from({ length: size }, (_, index) => index),
    prepare(root) {
      if (!root.insert) throw new Error('Positional insert is unavailable');
      return () => root.insert!(0, -1);
    },
  }),
  /** n unrelated live leaves surround one context reader and a fixed change cone. */
  'context-change': (size: number): Scenario => ({
    schema: createFlatSchema(size, undefined, {
      reader: { type: 'number', controls: { visible: '@.shown' } },
    }),
    initialValue: { reader: 0, ...createFlatValue(size, 0) },
    context: { shown: false },
    prepare(root, engine) {
      if (!engine.setContext)
        throw new Error('Binding context changes are unavailable');
      const context = { shown: true };
      return () => engine.setContext!(root, context);
    },
  }),
  'subtree-reset': createSubtreeReset,
  /** m distinct batch members grow with n; each changes only its own input. */
  'batch-write': (size: number): Scenario => ({
    schema: createFlatSchema(size),
    initialValue: createFlatValue(size, 0),
    prepare(root, engine) {
      if (!engine.writeBatch) throw new Error('Group writes are unavailable');
      const members = Array.from({ length: size }, (_, index) =>
        requireNode(root, `/v${index}`),
      );
      return () => engine.writeBatch!(root, members);
    },
  }),
  /** n retained sources; one leaf edit, no lifetime changes, and one commit trigger. */
  commit: (size: number): Scenario => ({
    schema: createFlatSchema(size),
    initialValue: createFlatValue(size, 0),
    prepare(root) {
      const node = requireNode(root, '/v0');
      return () => node.setValue(1);
    },
  }),
  /** n matching watchers and n subscriber callbacks; one fixed anchor changes. */
  delivery: (size: number): Scenario => ({
    schema: createFlatSchema(
      size,
      { type: 'number', controls: { watch: ['../anchor'] } },
      { anchor: { type: 'number' } },
    ),
    initialValue: { anchor: 0, ...createFlatValue(size, 0) },
    prepare(root, _engine, listener) {
      for (let index = 0; index < size; index++)
        requireNode(root, `/v${index}`).subscribe(listener);
      const anchor = requireNode(root, '/anchor');
      return () => anchor.setValue(1);
    },
  }),
} satisfies Record<string, (size: number) => Scenario>;
