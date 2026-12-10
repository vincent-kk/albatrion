import type { CorpusScene } from './types';

/**
 * Tell the scale scenes of corpus K (createScaleScenes, 64 to 256 fields) from its small scenes, so a
 * loop over the corpus can run its scale scenes in the workload file and the rest in the behavior file.
 * @param scene - A corpus scene
 * @returns Whether createScaleScenes made the scene; its names start with `scale `
 */
export const isScaleScene = (scene: CorpusScene): boolean =>
  scene.name.startsWith('scale ');
