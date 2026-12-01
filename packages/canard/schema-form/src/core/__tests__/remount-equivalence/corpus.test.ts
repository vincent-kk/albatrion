import { beforeEach, expect, it } from 'vitest';

import { createOmitEmptyDifferences } from '@/schema-form/__tests__/fixtures/remountEquivalence/createOmitEmptyDifferences';
import { createRejectedNumberDifferences } from '@/schema-form/__tests__/fixtures/remountEquivalence/createRejectedNumberDifferences';
import { encodeValue } from '@/schema-form/__tests__/fixtures/remountEquivalence/encodeValue';
import { generateCorpus } from '@/schema-form/__tests__/fixtures/remountEquivalence/generateCorpus';
import type {
  RemountMismatch,
  RemountScene,
} from '@/schema-form/__tests__/fixtures/remountEquivalence/types';

import { checkCoreScene } from './helpers/checkCoreScene';

/**
 * Describe the raw data that the fixture drops from its saved output.
 * @param input - Corpus history with a family and variant encoded in its ID.
 * @returns Exact differences in prefix and observation order.
 */
function expectedSourceDifferences(input: RemountScene): RemountMismatch[] {
  const { group, id: scene, seed } = input;
  if (group === 'family-6') return createRejectedNumberDifferences(input);
  if (group === 'family-8') {
    const cousin = {
      path: '/nodes/~1rows/source/0/cousin',
      updated: 'C',
      fresh: ['missing'],
    };
    const value = {
      path: '/nodes/~1rows/source/0/value',
      updated: 'row',
      fresh: ['missing'],
    };
    const variant = Number(scene.split('-v').at(-1));
    const valueLeaves = Math.floor(variant / 4) % 4 === 3;
    return [
      {
        scene,
        seed,
        prefix: 1,
        differences: valueLeaves ? [value, cousin] : [cousin],
      },
      { scene, seed, prefix: 3, differences: [value, cousin] },
    ];
  }
  if (group === 'family-9')
    return [
      {
        scene,
        seed,
        prefix: 6,
        differences: [
          { path: '/nodes/~1rows/source', updated: [], fresh: undefined },
        ],
      },
    ];
  if (group === 'family-11')
    return [0, 1, 2, 3].map((prefix) => {
      const children = prefix < 2 ? [0] : [0, 1];
      return {
        scene,
        seed,
        prefix,
        differences: [
          ...children.map((index) => ({
            path: `/nodes/~1tree~1children/source/${index}/children`,
            updated: [],
            fresh: ['missing'],
          })),
          ...children.map((index) => ({
            path: `/nodes/~1tree~1children~1${index}~1children/source`,
            updated: [],
            fresh: undefined,
          })),
        ],
      };
    });
  if (group === 'family-14')
    return [
      {
        scene,
        seed,
        prefix: 1,
        differences: createOmitEmptyDifferences('~1source~1data'),
      },
    ];
  return [];
}

for (const family of [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15]) {
  it(`family ${family} matches fresh mounts after every public write`, async ({
    task,
  }) => {
    const count = task.file.projectName?.startsWith('verify-') ? 1024 : 128;
    const scenes = generateCorpus(443, count).filter(
      (scene) => scene.group === `family-${family}`,
    );
    const mismatches = [];
    for (const scene of scenes)
      mismatches.push(...(await checkCoreScene(scene, false)));
    Object.assign(task.meta, {
      remount: encodeValue(mismatches),
      corpus: {
        family,
        count: scenes.length,
        prefixes: scenes.reduce(
          (total, scene) => total + scene.writes.length + 1,
          0,
        ),
      },
    });
    console.log(
      'REMOUNT_CORPUS_COUNT',
      JSON.stringify({
        family,
        count: scenes.length,
        prefixes: scenes.reduce(
          (total, scene) => total + scene.writes.length + 1,
          0,
        ),
        project: task.file.projectName,
      }),
    );
    expect(mismatches).toStrictEqual(scenes.flatMap(expectedSourceDifferences));
  }, 120000);
}

beforeEach(({ task }) => {
  Object.assign(task.meta, { project: task.file.projectName });
});
