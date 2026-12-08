import { expect, it } from 'vitest';

import { buildDefaultReplay } from './fixtures/defaultReplay/buildDefaultReplay';
import { rankShiftGuardScenes } from './fixtures/defaultReplay/nativeInputGuardScenes';

/** The borrowed-reading producer, observed at its first line with the occurrence pointer in scope. */
const file = 'core/engine/settle/solve/utils/view/utils/readBorrowedPublishedField.ts';
const anchor = '  const capturedField = readPublicationField(observations.captures, pointer);';
const borrowed: string[] = [];

let builder: ReturnType<typeof buildDefaultReplay> | undefined;
// The order of readings, their ranks and every public channel are judged against the base in the reached-view corpus.
it.each(rankShiftGuardScenes)('borrows the nested children of the owner in %s', async (_name, scene) => {
  const current = await (builder ??= buildDefaultReplay('current', { capture: borrowed, transform(code, path) {
    if (path !== file) return code;
    if (code.split(anchor).length !== 2) throw new Error('Missing borrowed reading anchor');
    return code.replace(anchor, `  Reflect.get(globalThis, '__rankShiftBorrowed__')?.push(pointer);\n${anchor}`);
  } }));
  borrowed.length = 0;
  Reflect.set(globalThis, '__rankShiftBorrowed__', borrowed);
  try {
    current(scene);
  } finally {
    Reflect.deleteProperty(globalThis, '__rankShiftBorrowed__');
  }
  expect(borrowed, 'borrowed nested readings').toContain('/obj/inner/deep/leaf');
}, 60_000);
