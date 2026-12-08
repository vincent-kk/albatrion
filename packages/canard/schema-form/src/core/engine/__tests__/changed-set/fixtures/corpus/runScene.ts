import type { CorpusRoot, CorpusScene } from './types';

/** Lets publication and validation queued by an operation finish before the next step. */
const tick = () => new Promise((resolve) => setTimeout(resolve, 0));

/**
 * Mount a scene and apply its steps, naming the running step for the probe's records.
 * @param scene - Corpus scene
 * @param setStep - Receives `load` before the mount and `<ordinal> <label>` before each step
 * @returns The mounted root after the last step
 * @throws The first error a step throws, so a broken scene never passes silently
 */
export async function runScene(
  scene: CorpusScene,
  setStep: (step: string) => void,
): Promise<CorpusRoot> {
  setStep('load');
  const root = scene.mount();
  await tick();
  for (let ordinal = 0; ordinal < scene.steps.length; ordinal++) {
    const [label, run] = scene.steps[ordinal];
    setStep(`${ordinal + 1} ${label}`);
    run(root);
    await tick();
  }
  return root;
}
