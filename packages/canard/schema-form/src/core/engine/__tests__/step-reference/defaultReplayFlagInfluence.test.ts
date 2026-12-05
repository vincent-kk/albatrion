import { expect, it } from 'vitest';

import { flagInfluenceScenes } from './fixtures/defaultReplay/flagInfluenceScenes';
import { getDefaultReplays } from './fixtures/defaultReplay/getDefaultReplays';

it.each(flagInfluenceScenes)('keeps ordered flag observations when a field %s', async (name, scene) => {
  const replay = await getDefaultReplays(scene, name);
  expect(replay.outputs).toHaveLength(1 + (scene.operations?.length ?? 0));
}, 60_000);
