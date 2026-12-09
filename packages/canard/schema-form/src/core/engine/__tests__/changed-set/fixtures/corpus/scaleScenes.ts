import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';

import { ValidationMode } from '../../../../types/state';
import { scenarios } from '../../../scale-table/fixtures/scenarios/scenarios';
import { sourceEngine } from '../../../scale-table/fixtures/sourceEngine';
import type { CorpusRoot, CorpusScene } from './types';

/** Corpus size of the scale scenarios; design 3 runs them at 64 and never above 1,024. */
const SIZE = 64;

/**
 * The ten scale scenarios, mounted like the scale table's source engine.
 * The scenario's own preparation is one step and its measured operation is the next.
 * @param size - Scenario width, corpus K's 64 when absent; never above 1,024
 * @returns One corpus scene per scale scenario, in the scale table's order
 */
export function createScaleScenes(size: number = SIZE): CorpusScene[] {
  return Object.entries(scenarios).map(([name, createScenario]) => {
    const scenario = createScenario(size);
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
