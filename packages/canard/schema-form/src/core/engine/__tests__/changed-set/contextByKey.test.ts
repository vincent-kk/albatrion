// Design 4 section 5 scene a: the handler context by key. After every Solve of corpus K, each
// live reading's parentValue, parentJSONSchema, rootValue, rootJSONSchema and context must be the
// values read by key from the same sealed view; two exit resolvers pin the key order a resolver
// receives from a compact and from an eager context.
import { describe, expect, it, vi } from 'vitest';

import {
  type ContextCall,
  createContextScenes,
} from './fixtures/context/createContextScenes';
import {
  type ContextObservation,
  observeContext,
} from './fixtures/context/observeContext';
import { createCorpus } from './fixtures/corpus/createCorpus';
import { mountForm } from './fixtures/corpus/mountForm';
import type { CorpusRoot, CorpusScene } from './fixtures/corpus/types';
import { requireAt } from './fixtures/corpus/writeAt';

// Hoisted above every import, so the engine mocks install before any engine module loads.
await vi.hoisted(() => import('./fixtures/probe/installEngineProbe'));

/** Live readings compared over corpus K, pinned so that a shrinking corpus is visible. */
const READINGS_COMPARED = 10_522;

/** The reading's own coordinates, first in both forms. */
const OWN_KEYS = ['dataPath', 'schemaPath', 'jsonSchema'];

const corpus = createCorpus();
const observations = new Map<string, Promise<ContextObservation>>();

/** Run one scene once; later tests reuse its observation. */
const observe = (scene: CorpusScene) => {
  let observation = observations.get(scene.name);
  if (!observation) {
    observation = observeContext(scene);
    observations.set(scene.name, observation);
  }
  return observation;
};

describe('each live context against a keyed read of the same view', () => {
  for (const scene of corpus)
    it(`every context member equals the keyed read in ${scene.name}`, async () => {
      const observed = await observe(scene);
      expect(observed.differences).toEqual([]);
      expect(observed.readings).toBeGreaterThan(0);
    });
});

it('compares the context of every live reading of every Solve of the corpus', async () => {
  let readings = 0;
  for (const scene of corpus) readings += (await observe(scene)).readings;
  expect(readings).toBe(READINGS_COMPARED);
});

/** A node that accepts an exit resolver, as the public field node does. */
interface ResolverNode extends CorpusRoot {
  onInactive(
    listener: (value: unknown, context: Record<string, unknown>) => unknown,
  ): () => void;
}

/** Narrow a mounted node to one that accepts an exit resolver. */
const hasResolver = (node: CorpusRoot): node is ResolverNode =>
  typeof Reflect.get(node, 'onInactive') === 'function';

// The compact context of a plain scalar lists `context` before `rootValue`; the eager context of a
// field with an authored inactiveValue lists it last, as the model does. Design 4 section 2.2
// names this as the one difference the single keyed form changes.
it('pins the key order an exit resolver receives from a compact and from an eager context', async () => {
  const keys: Record<string, string[]> = {};
  const root = mountForm(
    {
      type: 'object',
      properties: {
        on: { type: 'boolean' },
        plain: { type: 'string', controls: { active: '../on' } },
        authored: {
          type: 'string',
          controls: {
            active: '../on',
            inactiveValue: (_value: unknown, context: object) => {
              keys.authored = Object.keys(context);
              return undefined;
            },
          },
        },
      },
    },
    { on: true, plain: 'p', authored: 'q' },
  );
  await new Promise((resolve) => setTimeout(resolve, 0));
  const plain = requireAt(root, '/plain');
  if (!hasResolver(plain)) throw new Error('The field node has no onInactive');
  plain.onInactive((_value, context) => {
    keys.plain = Object.keys(context);
    return undefined;
  });
  requireAt(root, '/on').setValue(false);
  await new Promise((resolve) => setTimeout(resolve, 0));
  expect(keys).toEqual({
    plain: [
      ...OWN_KEYS,
      'parentValue',
      'parentJSONSchema',
      'context',
      'rootValue',
      'rootJSONSchema',
    ],
    authored: [
      ...OWN_KEYS,
      'parentValue',
      'parentJSONSchema',
      'rootValue',
      'rootJSONSchema',
      'context',
    ],
  });
});

describe('the scenes the reviewer adds to scene a', () => {
  const calls: ContextCall[] = [];
  const scenes = createContextScenes(calls);
  const sampled = ['/', '/p', '/p/a', '/pair', '/a'];
  const runs = new Map<string, Promise<ContextObservation>>();
  const run = (scene: CorpusScene) => {
    let observation = runs.get(scene.name);
    if (!observation) {
      observation = observeContext(scene, sampled);
      runs.set(scene.name, observation);
    }
    return observation;
  };
  for (const scene of scenes)
    it(`every context member equals the keyed read in ${scene.name}`, async () => {
      const observed = await run(scene);
      expect(observed.differences).toEqual([]);
      expect(observed.samples).toEqual(SAMPLES[scene.name]);
    });
  it('pins every handler call of the four scenes', async () => {
    for (const scene of scenes) await run(scene);
    expect(calls).toEqual(CALLS);
  });
});

/** Key order of a compact context: `context` before `rootValue`. */
const COMPACT_KEYS = [
  ...OWN_KEYS,
  'parentValue',
  'parentJSONSchema',
  'context',
  'rootValue',
  'rootJSONSchema',
];

/** Key order of an eager context and of the model: `context` last. */
const EAGER_KEYS = [
  ...OWN_KEYS,
  'parentValue',
  'parentJSONSchema',
  'rootValue',
  'rootJSONSchema',
  'context',
];

/** One expected handler call; every call of these scenes has both schemas and an empty form context. */
const call = (
  handler: string,
  keys: readonly string[],
  parentValue: string,
  rootValue: string,
): ContextCall => ({
  handler,
  keys,
  parentValue,
  rootValue,
  context: '{}',
  parentJSONSchema: 'present',
  rootJSONSchema: 'present',
});

// Reviewer break scene 1: the omitted parent gives `parentValue` undefined, not null, and the
// departing child sees the baseline's root, where `p` is omitted. A child that departs with its
// parent sees the parent's baseline output. Reviewer break scene 2: the injection sees the
// firing Solve's root (`a` = 5); the resolver of the same operation sees the baseline's (`a` = 1).
const CALLS: readonly ContextCall[] = [
  call('/p/a onInactive', COMPACT_KEYS, 'undefined', '{"on":true}'),
  call(
    '/p onInactive',
    EAGER_KEYS,
    '{"on":true,"p":{"a":"x"}}',
    '{"on":true,"p":{"a":"x"}}',
  ),
  call(
    '/p/a onInactive',
    COMPACT_KEYS,
    '{"a":"x"}',
    '{"on":true,"p":{"a":"x"}}',
  ),
  call(
    '/a onInactive',
    COMPACT_KEYS,
    '{"on":true,"a":"x","b":"y"}',
    '{"on":true,"a":"x","b":"y"}',
  ),
  call('/a inject', EAGER_KEYS, '{"on":true,"a":1}', '{"on":true,"a":1}'),
  call('/a inject', EAGER_KEYS, '{"on":true,"a":5}', '{"on":true,"a":5}'),
  call('/a onInactive', EAGER_KEYS, '{"on":true,"a":1}', '{"on":true,"a":1}'),
];

/** Sampled context members per scene and Solve. */
const SAMPLES: Readonly<Record<string, readonly string[]>> = {
  'context omitted parent': [
    'load solve 1 / parentValue null parentJSONSchema null',
    'load solve 1 /p parentValue {"on":true} parentJSONSchema present',
    'load solve 1 /p/a parentValue undefined parentJSONSchema present',
    '2 /on <- false solve 1 / parentValue null parentJSONSchema null',
    '2 /on <- false solve 1 /p parentValue {"on":false} parentJSONSchema present',
  ],
  'context child departs with its parent': [
    'load solve 1 / parentValue null parentJSONSchema null',
    'load solve 1 /p parentValue {"on":true,"p":{"a":"x"}} parentJSONSchema present',
    'load solve 1 /p/a parentValue {"a":"x"} parentJSONSchema present',
    '3 /on <- false solve 1 / parentValue null parentJSONSchema null',
  ],
  'context virtual group whose member departs': [
    'load solve 1 / parentValue null parentJSONSchema null',
    'load solve 1 /a parentValue {"on":true,"a":"x","b":"y"} parentJSONSchema present',
    'load solve 1 /pair parentValue {"on":true,"a":"x","b":"y"} parentJSONSchema present',
    '2 /on <- false solve 1 / parentValue null parentJSONSchema null',
    '2 /on <- false solve 1 /pair parentValue {"on":false,"b":"y"} parentJSONSchema present',
  ],
  'context injection fires, then its field departs in the same operation': [
    'load solve 1 / parentValue null parentJSONSchema null',
    'load solve 1 /a parentValue {"on":true,"a":1} parentJSONSchema present',
    '2 /a <- 5 solve 1 / parentValue null parentJSONSchema null',
    '2 /a <- 5 solve 1 /a parentValue {"on":true,"a":5} parentJSONSchema present',
    '2 /a <- 5 solve 2 / parentValue null parentJSONSchema null',
  ],
};
