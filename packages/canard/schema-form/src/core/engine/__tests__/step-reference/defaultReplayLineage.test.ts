import { expect, it } from 'vitest';

import { buildDefaultReplay } from './fixtures/defaultReplay/buildDefaultReplay';
import { compareDefaultReplay } from './fixtures/defaultReplay/compareDefaultReplay';
import { instrumentLineageReplay } from './fixtures/defaultReplay/instrumentLineageReplay';
import { lineageReplayScenes } from './fixtures/defaultReplay/lineageReplayScenes';

let replayEngines: Promise<Awaited<ReturnType<typeof buildDefaultReplay>>[]> | undefined;
let borrowedRecords = 0;
let changedRow = false;
let borrowedDuringUnrelatedEdit = 0;
let changedDuringUnrelatedEdit = 0;
let regeneratedDuringUnrelatedEdit = 0;
const repaired = new Set<number>();

it.each(lineageReplayScenes)('replays lineage and charges for %s', async (name, scene) => {
  const [frozen, current] = await (replayEngines ??= Promise.all([
    buildDefaultReplay('frozen'),
    buildDefaultReplay('current', {
      capture: {
        open() { repaired.clear(); },
        regenerate(pointer: string, ordinal: number) {
          if (pointer === '/rows') repaired.add(ordinal);
        },
        mark(pointer: string, width: number) {
          if (pointer === '/rows' && changedRow) changedDuringUnrelatedEdit += width;
        },
        begin(paths: readonly string[]) {
          changedRow = paths.includes('/rows/7/spare');
          if (changedRow) regeneratedDuringUnrelatedEdit = repaired.size;
        },
        borrow(pointer: string, width: number) {
          if (pointer !== '/rows') return;
          borrowedRecords += width;
          if (changedRow) borrowedDuringUnrelatedEdit += width;
        },
      },
      transform: instrumentLineageReplay,
    }),
  ]));
  borrowedRecords = 0;
  borrowedDuringUnrelatedEdit = 0;
  changedDuringUnrelatedEdit = 0;
  regeneratedDuringUnrelatedEdit = 0;
  const expected = frozen(scene);
  const actual = current(scene);
  compareDefaultReplay(actual, expected, name);
  if (name === 'formula-supplied objects in unchanged records') {
    expect(borrowedRecords).toBeGreaterThanOrEqual(7);
    expect(borrowedDuringUnrelatedEdit).toBe(7);
    expect(regeneratedDuringUnrelatedEdit).toBe(8);
    expect(changedDuringUnrelatedEdit).toBe(1);
  }
}, 120_000);
