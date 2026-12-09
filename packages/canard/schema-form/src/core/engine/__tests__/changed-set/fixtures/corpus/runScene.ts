import type { CorpusRoot, CorpusScene } from './types';

/** Lets publication and validation queued by an operation finish before the next step. */
const tick = () => new Promise((resolve) => setTimeout(resolve, 0));

/**
 * Mount a scene and apply its steps, naming the running step for the probe's records.
 * @param scene - Corpus scene
 * @param setStep - Receives `load` before the mount and `<ordinal> <label>` before each step
 * @param afterStep - Observes the root after the load and after each step has settled
 * @returns The mounted root after the last step
 * @throws The first error a step throws, so a broken scene never passes silently
 */
export async function runScene(
  scene: CorpusScene,
  setStep: (step: string) => void,
  afterStep?: (root: CorpusRoot, step: string) => void,
): Promise<CorpusRoot> {
  setStep('load');
  const root = scene.mount();
  await tick();
  afterStep?.(root, 'load');
  for (let ordinal = 0; ordinal < scene.steps.length; ordinal++) {
    const [label, run] = scene.steps[ordinal];
    const step = `${ordinal + 1} ${label}`;
    setStep(step);
    run(root);
    await tick();
    afterStep?.(root, step);
  }
  return root;
}
