// The prover's claims about the close (section 2 point 1) and about Solves of several layouts
// (section 7), run on the present code with judge W's comparison in every Solve. The row directory's
// close is observed by wrapping CheckpointRows.prototype.finishCoordinates and finish; the wrap calls
// the original and returns its result unchanged.
import { describe, expect, it, vi } from 'vitest';

import type { InstanceId } from '../../settle/types/address';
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

// Hoisted above every import, so the engine mocks install before any engine module loads.
await vi.hoisted(() => import('./fixtures/fullWalk/installFullWalkProbe'));

/** The parts of a sealed directory version these tests read. */
interface Version {
  readonly rows: { read(address: number): { reading?: { instance: number; context: { dataPath: string } } } | undefined };
  readonly live: { read(instance: number): number | undefined };
  readonly order: { read(ordinal: number): InstanceId | undefined };
  readonly liveCount: number;
  readonly rowCount: number;
}

/** One close of the directory: the version it was opened on and the lifetimes it retires. */
interface Close {
  readonly base: object | undefined;
  readonly publishes: boolean;
  readonly retired: string[];
  /** The version a closing layout hands to the next one. */
  sealed?: object;
}

let closes: Close[] = [];
const finishCoordinates = CheckpointRows.prototype.finishCoordinates;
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
const finish = CheckpointRows.prototype.finish;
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

// Each claim below reads the pinned lines; the test above proves the pins equal the present run.
const { lines } = CLOSE_FACTS.closes as { lines: readonly string[] };
const lineOf = (prefix: string) => {
  const line = lines.find((candidate) => candidate.startsWith(prefix));
  if (!line) throw new Error(`no Solve ${prefix}`);
  return line;
};

describe('the prover claims about the close and the layouts', () => {
  it('confirms the claim (section 2 point 1): in a mode-change Solve, which the one-rule design holds nothing for, the close still retires the departed predecessor lifetime', () => {
    expect(lineOf('M a mode change in the Solve that gates g off 2 /src <- 3 option 8 solve 1')).toContain(
      "[mode change] previous view present, previously live 4; layout 1 publishes on the preceding view's rows, retires #3 /g;",
    );
  });

  it('records the Solves with no previous view: every load retires none, and after a failure the directory opens on a version other than the preceding view while previously live is not empty', () => {
    for (const line of lines.filter((candidate) => candidate.includes('no previous view')))
      expect(line).toContain('retires none');
    expect(lineOf('F2 a value that makes a loop diverge, then a batch that repairs it and gates g off 3 /n <- 0 and /k <- 1 in one batch solve 1')).toContain(
      '[after a failure, no previous view] previous view absent, previously live 7; layout 1 publishes on another version, retires none;',
    );
  });

  it('confirms the claim (section 7 point 1): in every Solve of several layouts, layout k + 1 opens on the version layout k sealed, not on the preceding view', () => {
    const multi = lines.filter((line) => line.includes('layout 2 '));
    expect(multi).toHaveLength(11);
    for (const line of multi)
      for (const [, layout, base] of line.matchAll(/layout (\d+) (?:publishes|seals) on ([^,]+),/g))
        if (layout !== '1') expect(base).toBe(`layout ${Number(layout) - 1}`);
  });

  it("confirms the claim (design section 3 line 1, the held view is P): no kept reading of any Solve comes from an earlier layout's rows; every kept reading is the preceding committed view's", () => {
    for (const line of lines) expect(line).toContain('from an earlier layout 0,');
  });
});
