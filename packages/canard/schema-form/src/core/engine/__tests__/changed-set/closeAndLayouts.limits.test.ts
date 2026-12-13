// The prover's claims about the close (section 2 point 1) and about Solves of several layouts
// (section 7), run on the present code with judge W's comparison in every Solve. The row directory's
// close is observed by wrapping CheckpointRows.prototype.finishCoordinates and finish; the wrap calls
// the original and returns its result unchanged.
import { describe, expect, it, vi } from 'vitest';

import { CheckpointRows } from '../../settle/solve/utils/projection/candidate/rows/CheckpointRows';
import { CheckpointReadings } from '../../settle/solve/utils/view/CheckpointReadings';
import { CLOSE_FACTS } from './fixtures/claims/closePins';
import {
  createFailureScenes,
  thrown,
} from './fixtures/claims/createFailureScenes';
import { createProverScenes } from './fixtures/claims/createProverScenes';
import { createCorpus } from './fixtures/corpus/createCorpus';
import type { CorpusScene } from './fixtures/corpus/types';
import { createOtherFamilyScenes } from './fixtures/fullWalk/createOtherFamilyScenes';
import { observeFullWalk } from './fixtures/fullWalk/observeFullWalk';
import { dumpObserved } from './fixtures/fullWalk/observeSceneFacts';
import { type Version, type Close, finishCoordinates, finish } from './fixtures/closeAndLayouts.setup';

// Hoisted above every import, so the engine mocks install before any engine module loads.
await vi.hoisted(() => import('./fixtures/fullWalk/installFullWalkProbe'));

let closes: Close[] = [];
CheckpointRows.prototype.finishCoordinates = function (publishesReadings = true) {
  const base: Version | undefined = Reflect.get(this, '__previous__');
  const coordinates = finishCoordinates.call(this, publishesReadings);
  const live: Version['live'] = Reflect.get(this, '__live__');
  const retired: string[] = [];
  // Independent of the close's own list: the base order scanned for the lifetimes live in the base
  // and no longer live once the close has run, each read at its base row.
  if (publishesReadings && base)
    for (let ordinal = 0; ordinal < base.liveCount; ordinal++) {
      const instance = base.order.read(ordinal);
      if (instance === undefined || live.read(instance) !== undefined) continue;
      const address = base.live.read(instance);
      const reading = address === undefined ? undefined : base.rows.read(address)?.reading;
      retired.push(`#${instance} ${reading?.context.dataPath ?? '?'}`);
    }
  closes.push({ base, publishes: publishesReadings, retired });
  return coordinates;
};
CheckpointRows.prototype.finish = function (publishesReadings = true) {
  const version = finish.call(this, publishesReadings);
  closes[closes.length - 1].sealed = version;
  return version;
};

const prover = createProverScenes();
const { modeChange, modeChangeDeparture, failure, transientFailure } = createFailureScenes();
const scenes: readonly CorpusScene[] = [
  ...createCorpus(),
  ...createOtherFamilyScenes([]),
  prover['4'].scene,
  prover['4b'].scene,
  prover['5c'].scene,
  modeChange,
  modeChangeDeparture,
  failure,
  transientFailure,
];

/** Per Solve: what it holds, each layout's base, what each close retires, and where kept readings come from. */
async function observeCloses(scene: CorpusScene): Promise<{ lines: string[]; differences: string[] }> {
  const lines: string[] = [];
  closes = [];
  let precedingFailed = false;
  const { differences } = await observeFullWalk(scene, {
    inspect: (call, label) => {
      const solveCloses = closes;
      closes = [];
      const { input } = call;
      const previous = input.canonicalBindings?.previous?.fields;
      const kind = [
        input.load !== undefined && 'load',
        input.canonicalBindings?.isModeChanged && 'mode change',
        precedingFailed && 'after a failure',
        previous === undefined && 'no previous view',
      ].filter(Boolean).join(', ') || 'held';
      precedingFailed = call.solution.exhausted.length > 0 || call.solution.arrayFailure !== undefined ||
        call.solution.lineageFailure !== undefined;
      const committedRows: unknown = previous instanceof CheckpointReadings ? previous.checkpoint.rows : undefined;
      const sealedRows = solveCloses.map(({ sealed: version }) => version && Reflect.get(version, 'rows'));
      const describeBase = (base: object | undefined) => {
        if (base === undefined) return 'none';
        const rows: unknown = Reflect.get(base, 'rows');
        if (rows === committedRows) return "the preceding view's rows";
        const layout = sealedRows.indexOf(rows);
        return layout >= 0 ? `layout ${layout + 1}` : 'another version';
      };
      const layoutReadings = new Set<object>();
      for (const { sealed: version, publishes } of solveCloses) {
        if (publishes || !version) continue;
        const { rows, rowCount } = version as unknown as Version;
        for (let address = 0; address < rowCount; address++) {
          const reading = rows.read(address)?.reading;
          if (reading) layoutReadings.add(reading);
        }
      }
      const origins = { preceding: 0, layout: 0, fresh: 0 };
      for (const [instance, reading] of call.product!.view.fields) {
        if (previous?.get(instance) === reading) origins.preceding++;
        else if (layoutReadings.has(reading)) origins.layout++;
        else origins.fresh++;
      }
      const closesLine = solveCloses.map(({ base, publishes, retired }, index) =>
        `layout ${index + 1} ${publishes ? 'publishes' : 'seals'} on ${describeBase(base)}, retires ${retired.join(' ') || 'none'}`);
      lines.push(
        `${scene.name} ${label} [${kind}] previous view ${previous === undefined ? 'absent' : 'present'}, previously live ${input.previouslyLiveInstances.size}; ${closesLine.join('; ')}; readings from the preceding view ${origins.preceding}, from an earlier layout ${origins.layout}, new ${origins.fresh}`,
      );
    },
  });
  return { lines, differences };
}

describe('the close and the layouts on the present code', () => {
  it('records every Solve of K, S1 to S10, prover scenes 4, 4b and 5c, P13 and a failing loop', async () => {
    thrown.length = 0;
    const lines: string[] = [];
    for (const scene of scenes) {
      const observed = await observeCloses(scene);
      expect(observed.differences).toEqual([]);
      lines.push(...observed.lines);
    }
    const facts = { lines, thrown: [...thrown] };
    dumpObserved('closes', facts);
    expect(facts).toEqual(CLOSE_FACTS.closes);
  });
});
