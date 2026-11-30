import { describe, it } from 'vitest';

import { assertBoundaryScene } from './fixtures/assertBoundaryScene';
import { refreshScenes } from './fixtures/scenes/refresh';

describe('boundary scenes: refresh', () => {
  it.each(refreshScenes)('$id', (scene) =>
    assertBoundaryScene(
      scene.state === 'known' &&
      scene.id === 'refresh/typed-value-cleared-by-unset-rule'
        ? { ...scene, state: 'expected' }
        : scene,
    ),
  );
});
