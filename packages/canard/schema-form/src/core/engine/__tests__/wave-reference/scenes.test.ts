import { describe, expect, it } from 'vitest';

import {
  type ModelScene,
  type ModelWave,
  installHandlers,
  readModelScenes,
  showValue,
} from '../fixtures/modelScenes';
import type { Change } from './extras';
import { MODEL_HOST } from './fixtures/modelHost';
import { toAddress, toInput } from './fixtures/sceneInput';
import { type Outcome, createWaveForm } from './waveForm';

const SCENES = readModelScenes();
const WAVE_LIMIT = 6;

const showChanges = (changes: readonly Change[]): string =>
  changes
    .map(({ path, value }) => '#/' + path.join('/') + '=' + showValue(value))
    .join(', ') || '-';

/** Replay a scene and print it in the model's form. */
function replay(scene: ModelScene): ModelScene['expected'] {
  const form = createWaveForm(
    installHandlers(scene),
    scene.initial,
    MODEL_HOST,
    WAVE_LIMIT,
  );
  const watch = scene.watch.map((path) => toAddress(path.split('/').slice(1)));
  const show = (
    kind: 'own' | 'published',
    state?: Parameters<typeof form.read>[1],
  ) =>
    watch.map((path) => {
      const reading = form.read(path, state);
      return reading.isActive ? showValue(reading[kind]) : 'off';
    });
  const own: string[][] = [];
  const published: string[][] = [];
  const waves: ModelWave[] = [];
  const record = (label: string, outcome: Outcome): string | undefined => {
    if ('failure' in outcome)
      return label + ' ' + outcome.failure + ' ' + WAVE_LIMIT;
    outcome.waves.forEach((wave, index) =>
      waves.push({
        input: label,
        wave: index,
        values: show('own', wave.state),
        derived: showChanges(wave.derived),
        inject: showChanges(wave.injected),
        settled: wave.isSettled,
      }),
    );
    own.push(show('own'));
    published.push(show('published'));
    return undefined;
  };
  const bootError = record('boot', form.loaded);
  if (bootError !== undefined) return { error: bootError };
  for (const [index, step] of scene.steps.entries()) {
    const label = Object.keys(step)[0] + ' ' + (index + 1);
    const error = record(label, form.submit(toInput(step)));
    if (error !== undefined)
      return { error, keeps: { own: show('own'), public: show('published') } };
  }
  return { own, public: published, waves };
}

describe('wave reference', () => {
  it('reads every scene the model prints', () => {
    expect(SCENES).toHaveLength(90);
  });
  it.each(SCENES.map((scene) => [scene.name, scene] as const))(
    'matches the model on %s',
    (_, scene) => {
      expect(replay(scene)).toEqual(scene.expected);
    },
  );
});
