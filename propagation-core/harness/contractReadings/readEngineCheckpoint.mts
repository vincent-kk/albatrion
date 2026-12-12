// Unit H3: loaded by harness/plugin.mts in place of the product fixture __tests__/fixtures/readEngineCheckpoint.ts (new
// arm). A product root gets the original (imported under its absolute path, which the plugin leaves alone). For a root
// on the new engine each live reading (harness/follow/listLiveReadings.mts) answers, at its data address: `output`
// (`Reading.output`), `types` (`Reading.kinds`), `attachments` (the `injectTo.schemaPath` of each selected contribution,
// in `Reading.selections` order: the product's `injectDeclarations`). `hasTakenDefault` (the product's committed
// default mark, `memory`) has no contract member: reading it throws NotOnContract('hasTakenDefault').
import { readEngineCheckpoint as readProductCheckpoint } from '/Users/Vincent/Workspace/albatrion-worktrees/verify/packages/canard/schema-form/src/core/engine/__tests__/fixtures/readEngineCheckpoint.ts';
import type { FieldNode } from '/Users/Vincent/Workspace/albatrion-worktrees/verify/packages/canard/schema-form/src/core/surface/index.ts';
import { listLiveReadings } from '../follow/listLiveReadings.mts';
import { NotOnContract } from './NotOnContract.mts';
import { readContractEngine } from './readContractEngine.mts';

/**
 * Read each published output, solved kinds, attached handlers and committed default mark by data address.
 * @param root - Engine root with a completed settlement.
 * @returns Observations indexed by published data address
 * @throws Error when two live readings share one address, as the original does
 */
export function readEngineCheckpoint(root: FieldNode): ReturnType<typeof readProductCheckpoint> {
  const engine = readContractEngine(root);
  if (!engine) return readProductCheckpoint(root);
  const live = listLiveReadings(engine);
  const readings = new Map(
    live.map(({ path, reading }) => [
      path,
      {
        output: reading.output,
        types: [...reading.kinds],
        attachments: reading.selections.flatMap((contribution) => (contribution.injectTo ? [contribution.injectTo.schemaPath] : [])),
        get hasTakenDefault(): never {
          throw new NotOnContract('hasTakenDefault');
        },
      },
    ]),
  );
  if (readings.size !== live.length) throw new Error('Multiple fields at one published address');
  return readings;
}
