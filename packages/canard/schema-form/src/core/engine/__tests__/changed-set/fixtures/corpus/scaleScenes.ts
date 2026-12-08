import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';

import { ValidationMode } from '../../../../types/state';
import { sourceEngine } from '../../../scale-table/fixtures/sourceEngine';
import { scenarios } from '../../../scale-table/fixtures/scenarios/scenarios';
import type { CorpusRoot, CorpusScene } from './types';

/** Corpus size of the scale scenarios; design 3 runs them at 64 and never above 1,024. */
const SIZE = 64;

/**
 * The ten scale scenarios at size 64, mounted like the scale table's source engine.
 * The scenario's own preparation is one step and its measured operation is the next.
 * @returns One corpus scene per scale scenario, in the scale table's order
 */
export function createScaleScenes(): CorpusScene[] {
  return Object.entries(scenarios).map(([name, createScenario]) => {
    const scenario = createScenario(SIZE);
    let run: (() => void) | undefined;
    return {
      name: `scale ${name}`,
      mount: (): CorpusRoot =>
        nodeFromJSONSchema({
          jsonSchema: scenario.schema,
          defaultValue: scenario.initialValue,
          context: scenario.context,
          validationMode: ValidationMode.None,
        }),
      steps: scenario.prepare
        ? [
            [
              'prepare',
              (root) => {
                run = scenario.prepare!(root, sourceEngine, () => {});
              },
            ],
            ['operation', () => run!()],
          ]
        : [],
    };
  });
}
