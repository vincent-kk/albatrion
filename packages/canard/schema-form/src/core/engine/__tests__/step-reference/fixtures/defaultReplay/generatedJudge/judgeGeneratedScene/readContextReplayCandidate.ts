import type { ReplayScene } from '../../types';

/**
 * Propose a small witness for context equality or a withheld caller reference.
 * @param scene - Failing generated replay with an authored context sequence
 * @returns A root-only replay whose failure still needs the original comparison
 */
export function readContextReplayCandidate(scene: ReplayScene): ReplayScene {
  return {
    schema: { type: 'object' },
    value: {},
    context: scene.context,
    ...(scene.mount === false && { mount: false }),
    operations: scene.operations?.filter(({ kind }) => kind === 'mount' || kind === 'context'),
  };
}
