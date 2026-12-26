import { type TestContext, beforeEach, expect, it } from 'vitest';

import { createAncestorScenes } from '@/schema-form/__tests__/fixtures/remountEquivalence/createAncestorScenes';
import { createOmitEmptyDifferences } from '@/schema-form/__tests__/fixtures/remountEquivalence/createOmitEmptyDifferences';
import { createOverlayScenes } from '@/schema-form/__tests__/fixtures/remountEquivalence/createOverlayScenes';
import { createRelocatedScenes } from '@/schema-form/__tests__/fixtures/remountEquivalence/createRelocatedScenes';
import { createStarScenes } from '@/schema-form/__tests__/fixtures/remountEquivalence/createStarScenes';
import { encodeValue } from '@/schema-form/__tests__/fixtures/remountEquivalence/encodeValue';
import { overlayDifferencePaths } from '@/schema-form/__tests__/fixtures/remountEquivalence/overlayDifferencePaths';
import type {
  RemountMismatch,
  RemountScene,
} from '@/schema-form/__tests__/fixtures/remountEquivalence/types';

import { checkRenderScene } from './remount-equivalence/helpers/checkRenderScene';

const [emptyScene, trailingScene, typeScene, controlScene] =
  createOverlayScenes();

const trailingNodePaths = [
  ...overlayDifferencePaths['gap-overlay-trailing'].node.slice(0, 8),
  '/nodes/~1source~1data/source/length',
  '/nodes/~1source~1data/source/1',
  ...overlayDifferencePaths['gap-overlay-trailing'].node.slice(8),
  '/nodes/~1observer~1gate/source',
  '/nodes/~1observer~1gate/value',
];

/**
 * Replay scenes through the screen and keep mismatches and ignored writes in the task metadata.
 * @param scenes - Scenes replayed in order on separate forms.
 * @param task - The running test, whose metadata receives the diagnosis.
 * @returns Every mismatch of the scenes, in scene and prefix order.
 */
async function replayRenderScenes(
  scenes: readonly RemountScene[],
  task: TestContext['task'],
) {
  const mismatches: RemountMismatch[] = [];
  const ignored = [];
  for (const scene of scenes) {
    const result = await checkRenderScene(scene);
    mismatches.push(...result.mismatches);
    if (result.ignored.length)
      ignored.push({ scene: scene.id, prefixes: result.ignored });
  }
  Object.assign(task.meta, { remount: encodeValue(mismatches), ignored });
  return mismatches;
}

const gapScenes = [
  {
    group: 'star',
    scenes: createStarScenes(),
    expected: createStarScenes()
      .filter(({ id }) =>
        /^gap-star-(literal|prefix)-(direct|nested)-(value|context)$/.test(id),
      )
      .map(({ id: scene, seed }) => ({
        scene,
        seed,
        prefix: 1,
        differences: [
          { path: '/nodes/~1side/source', updated: {}, fresh: undefined },
          // An object without a value reads undefined; the live one keeps the {} it was written with.
          { path: '/nodes/~1side/value', updated: {}, fresh: undefined },
        ],
      })),
  },
  {
    group: 'relocated',
    scenes: createRelocatedScenes(),
    expected: (
      [
        ['gap-relocated-primer-value', 1],
        ['control-relocated-primer-presence', 0],
        ['control-relocated-primer-presence', 2],
      ] as const
    ).map(([scene, prefix]) => ({
      scene,
      seed: 443,
      prefix,
      differences: ['source', 'value'].map((member) => ({
        path: `/nodes/~1current~1x/${member}`,
        updated: {},
        fresh: undefined,
      })),
    })),
  },
  {
    group: 'ancestor',
    scenes: createAncestorScenes(),
    expected: createAncestorScenes()
      .filter(({ id }) => /^gap-ancestor-cousin-d[02]-c[24]-active$/.test(id))
      .flatMap(({ id: scene, seed }) => {
        const branch = scene.includes('-d2-')
          ? '~1box~1inner~1branch'
          : '~1branch';
        return [1, 3, 4].map((prefix) => ({
          scene,
          seed,
          prefix,
          differences: [branch, branch + '~1deep'].flatMap((path) =>
            ['source', 'value'].map((member) => ({
              path: `/nodes/${path}/${member}`,
              updated: {},
              fresh: undefined,
            })),
          ),
        }));
      }),
  },
];

for (const { group, scenes, expected } of gapScenes)
  it(`replays ${group} gap scenes through DOM and FormHandle`, async ({
    task,
  }) => {
    expect(await replayRenderScenes(scenes, task)).toEqual(expected);
  }, 120000);

// Each overlay scene asserts its exact difference paths from one VALUE-031 table row; any other difference fails.
// The trailing row also reaches the DOM.
it('replays the omitEmpty overlay scene through DOM and FormHandle', async ({
  task,
}) => {
  expect(await replayRenderScenes([emptyScene], task)).toStrictEqual([
    {
      scene: 'gap-overlay-empty',
      seed: 443,
      prefix: 1,
      differences: [
        ...createOmitEmptyDifferences('~1source~1data'),
        {
          path: '/nodes/~1observer~1gate/source',
          updated: {},
          fresh: undefined,
        },
        // An object without a value reads undefined; the live gate keeps the {} it was written with.
        {
          path: '/nodes/~1observer~1gate/value',
          updated: {},
          fresh: undefined,
        },
      ],
    },
  ]);
}, 120000);

it('replays the omitTrailingEmpty overlay scene through DOM and FormHandle', async ({
  task,
}) => {
  const mismatches = await replayRenderScenes([trailingScene], task);
  const { screen } = overlayDifferencePaths['gap-overlay-trailing'];
  expect(
    mismatches.map(({ scene, prefix, differences }) => [
      scene,
      prefix,
      differences.map(({ path }) => path),
    ]),
  ).toStrictEqual([
    ['gap-overlay-trailing', 1, [...trailingNodePaths, ...screen]],
  ]);
}, 120000);

it('replays the union type overlay scene through DOM and FormHandle', async ({
  task,
}) => {
  expect(await replayRenderScenes([typeScene], task)).toStrictEqual([
    {
      scene: 'gap-overlay-type',
      seed: 443,
      prefix: 1,
      differences: [
        { path: '/nodes/~1source~1data/source', updated: '2', fresh: 2 },
        {
          path: '/nodes/~1observer~1gate/source',
          updated: {},
          fresh: undefined,
        },
        {
          path: '/nodes/~1observer~1gate/value',
          updated: {},
          fresh: undefined,
        },
      ],
    },
  ]);
}, 120000);

it('replays the same-host omitEmpty control through DOM and FormHandle', async ({
  task,
}) => {
  expect(await replayRenderScenes([controlScene], task)).toStrictEqual([
    {
      scene: 'control-overlay-same-host',
      seed: 443,
      prefix: 1,
      differences: createOmitEmptyDifferences('~1cfg'),
    },
  ]);
}, 120000);

beforeEach(({ task }) => {
  Object.assign(task.meta, { project: task.file.projectName });
});
