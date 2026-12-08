import { expect, it } from 'vitest';

import { FormErrorCode } from '@/schema-form/errors';

import { borrowAuditVirtualNameConflicts } from './fixtures/defaultReplay/borrowAuditReplayScenes';
import { borrowedContentVirtualNameConflicts } from './fixtures/defaultReplay/borrowedContentReplayScenes';
import { buildDefaultReplay } from './fixtures/defaultReplay/buildDefaultReplay';
import { loadTypeLifetimeVirtualNameConflicts } from './fixtures/defaultReplay/loadTypeLifetimeReplayScenes';

/** Replay corpus forms whose virtual group shares its name with a real property of the same object. */
const scenes = [
  ...borrowAuditVirtualNameConflicts, ...loadTypeLifetimeVirtualNameConflicts, ...borrowedContentVirtualNameConflicts,
];

let builder: ReturnType<typeof buildDefaultReplay> | undefined;
it.each(scenes)('refuses %s at construction by its code', async (_name, scene) => {
  const current = await (builder ??= buildDefaultReplay('current'));
  let thrown: unknown;
  try {
    current(scene);
  } catch (error) {
    thrown = error;
  }
  expect(thrown, 'a refusal').toBeInstanceOf(Error);
  expect(Reflect.get(Object(thrown), 'code')).toBe(FormErrorCode.VirtualNameConflict);
}, 60_000);
