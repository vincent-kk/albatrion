import type { AuthoredSchema } from '../../../../foundations/types/jsonSchema';
import { createFlatSchema } from './createFlatSchema';
import { createFlatValue } from './createFlatValue';
import { createLeafWrite } from './createLeafWrite';
import { createLoad } from './createLoad';
import { createLoopDiscovery } from './createLoopDiscovery';
import { createSubtreeReset } from './createSubtreeReset';
import { requireNode } from './requireNode';
import type { Scenario } from './types';

/** The target-order workloads shared by source counting and frozen-bundle timing. */
export const scenarios = {
  'leaf-write': createLeafWrite,
  'loop-discovery': createLoopDiscovery,
  'object-write': (size: number): Scenario => {
    const initialValue = { source: 1, changed: 1, ...createFlatValue(size, 1) };
    const replacement = { ...initialValue, changed: 2 };
    return {
      description:
        'n formulas and input width grow, d stays 1 and c stays one changed leaf plus its root.',
      schema: createFlatSchema(
        size,
        { type: 'number', controls: { derived: '../source + 1' } },
        {
          source: { type: 'number' },
          changed: { type: 'number' },
        },
      ),
      initialValue,
      prepare(root) {
        // A real whole write releases mount-held formulas before the timed edit.
        root.setValue({ ...initialValue, changed: 0 });
        root.setValue(initialValue);
        return () => root.setValue(replacement);
      },
    };
  },
  load: createLoad,
  'load-defaults': (size: number): Scenario => ({
    description:
      'n leaves each claim one default, with d=1 and a fixed local cone per default.',
    schema: createFlatSchema(size, { type: 'number', default: 1 }),
    initialValue: {},
  }),
  'array-front-insert': (size: number): Scenario => ({
    description:
      'n unrelated flat leaves grow with fixed a=16, d=2 and c confined to the list and root.',
    schema: createFlatSchema(size, undefined, {
      list: { type: 'array', items: { type: 'number' } },
    }),
    initialValue: {
      list: Array.from({ length: 16 }, (_, index) => index),
      ...createFlatValue(size, 0),
    },
    prepare(root) {
      const list = requireNode(root, '/list');
      if (!list.insert) throw new Error('Positional insert is unavailable');
      return () => list.insert!(0, -1);
    },
  }),
  'context-change': (size: number): Scenario => ({
    description:
      'n unrelated leaves grow with d=1, one context reader and fixed c.',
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
  'batch-write': (size: number): Scenario => ({
    description:
      'm distinct writes grow with n=m, d=1 and a fixed c per member.',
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
  commit: (size: number): Scenario => ({
    description:
      'n retained sources grow with d=1, one edited slot and no lifetime changes.',
    schema: createFlatSchema(size),
    initialValue: createFlatValue(size, 0),
    prepare(root) {
      const node = requireNode(root, '/v0');
      return () => node.setValue(1);
    },
  }),
  delivery: (size: number): Scenario => {
    const watcherNames = Array.from({ length: 16 }, (_, index) => `w${index}`);
    const watcher: AuthoredSchema = {
      type: 'number',
      controls: { watch: ['../anchor'] },
    };
    return {
      description:
        'n unrelated subscribers grow with d=1, one changed anchor and a fixed c of 16 matching watchers.',
      schema: createFlatSchema(size, undefined, {
        anchor: { type: 'number' },
        ...Object.fromEntries(watcherNames.map((name) => [name, watcher])),
      }),
      initialValue: {
        anchor: 0,
        ...Object.fromEntries(watcherNames.map((name) => [name, 0])),
        ...createFlatValue(size, 0),
      },
      expectedDeliveries: watcherNames.length,
      prepare(root, _engine, listener) {
        for (const name of watcherNames)
          requireNode(root, `/${name}`).subscribe(listener);
        for (let index = 0; index < size; index++)
          requireNode(root, `/v${index}`).subscribe(listener);
        const anchor = requireNode(root, '/anchor');
        return () => anchor.setValue(1);
      },
    };
  },
} satisfies Record<string, (size: number) => Scenario>;
