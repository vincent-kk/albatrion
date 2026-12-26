import { type TestContext, beforeEach, expect, it } from 'vitest';

import { createAncestorScenes } from '@/schema-form/__tests__/fixtures/remountEquivalence/createAncestorScenes';
import { createOmitEmptyDifferences } from '@/schema-form/__tests__/fixtures/remountEquivalence/createOmitEmptyDifferences';
import { createOverlayScenes } from '@/schema-form/__tests__/fixtures/remountEquivalence/createOverlayScenes';
import { createRelocatedScenes } from '@/schema-form/__tests__/fixtures/remountEquivalence/createRelocatedScenes';
import { createStarScenes } from '@/schema-form/__tests__/fixtures/remountEquivalence/createStarScenes';
import { encodeValue } from '@/schema-form/__tests__/fixtures/remountEquivalence/encodeValue';
import { overlayDifferencePaths } from '@/schema-form/__tests__/fixtures/remountEquivalence/overlayDifferencePaths';
import type { RemountScene } from '@/schema-form/__tests__/fixtures/remountEquivalence/types';

import { checkCoreScene } from './helpers/checkCoreScene';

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
 * Replay one overlay scene and keep its mismatches in the task metadata for diagnosis.
 * @param scene - Overlay scene from createOverlayScenes.
 * @param task - The running test, whose metadata receives the encoded mismatches.
 * @returns Every mismatch of the scene, in prefix order.
 */
async function replayOverlayScene(
  scene: RemountScene,
  task: TestContext['task'],
) {
  const mismatches = await checkCoreScene(scene, false);
  Object.assign(task.meta, { remount: encodeValue(mismatches) });
  return mismatches;
}

it('literal-star state owners match a fresh public-output mount', async ({
  task,
}) => {
  const mismatches = [];
  for (const scene of createStarScenes())
    mismatches.push(...(await checkCoreScene(scene)));
  Object.assign(task.meta, { remount: encodeValue(mismatches) });
  expect(mismatches).toEqual(
    createStarScenes()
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
  );
}, 120000);

// Each overlay scene asserts its exact difference list from one VALUE-031 table row; any other difference fails.
it('projection overlays reach readers outside the overlay host: omitEmpty', async ({
  task,
}) => {
  expect(await replayOverlayScene(emptyScene, task)).toStrictEqual([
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

it('projection overlays reach readers outside the overlay host: omitTrailingEmpty', async ({
  task,
}) => {
  const mismatches = await replayOverlayScene(trailingScene, task);
  expect(
    mismatches.map(({ scene, prefix, differences }) => [
      scene,
      prefix,
      differences.map(({ path }) => path),
    ]),
  ).toStrictEqual([['gap-overlay-trailing', 1, trailingNodePaths]]);
}, 120000);

it('a gate-narrowed union keeps its raw source until a fresh load', async ({
  task,
}) => {
  expect(await replayOverlayScene(typeScene, task)).toStrictEqual([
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

it('a same-host omitEmpty overlay differs only in the omitted source and value', async ({
  task,
}) => {
  expect(await replayOverlayScene(controlScene, task)).toStrictEqual([
    {
      scene: 'control-overlay-same-host',
      seed: 443,
      prefix: 1,
      differences: createOmitEmptyDifferences('~1cfg'),
    },
  ]);
}, 120000);

it('relocated gates observe value-only changes after first locate', async ({
  task,
}) => {
  const mismatches = [];
  for (const scene of createRelocatedScenes())
    mismatches.push(...(await checkCoreScene(scene)));
  Object.assign(task.meta, { remount: encodeValue(mismatches) });
  expect(mismatches).toEqual(
    (
      [
        ['gap-relocated-primer-value', 1],
        // The first wave of a load reads the loaded primer, so the default creates the container before primer hides.
        ['control-relocated-primer-presence', 0],
        ['control-relocated-primer-presence', 2],
      ] as const
    ).map(([scene, prefix]) => ({
      scene,
      seed: 443,
      prefix,
      differences: [
        { path: '/nodes/~1current~1x/source', updated: {}, fresh: undefined },
        { path: '/nodes/~1current~1x/value', updated: {}, fresh: undefined },
      ],
    })),
  );
}, 120000);

it('the ancestor recheck lattice matches fresh mounts at every prefix', async ({
  task,
}) => {
  const mismatches = [];
  for (const scene of createAncestorScenes())
    mismatches.push(...(await checkCoreScene(scene)));
  Object.assign(task.meta, { remount: encodeValue(mismatches) });
  expect(mismatches).toEqual(
    createAncestorScenes()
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
            ['source', 'value'].map((reading) => ({
              path: `/nodes/${path}/${reading}`,
              updated: {},
              fresh: undefined,
            })),
          ),
        }));
      }),
  );
}, 120000);

beforeEach(({ task }) => {
  Object.assign(task.meta, { project: task.file.projectName });
});
