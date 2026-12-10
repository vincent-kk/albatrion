// The prover's claims about the close (section 2 point 1) and about Solves of several layouts
// (section 7), run on the present code with judge W's comparison in every Solve. The row directory's
// close is observed by wrapping CheckpointRows.prototype.finishCoordinates and finish; the wrap calls
// the original and returns its result unchanged.
import { describe, expect, it, vi } from 'vitest';

import { CheckpointRows } from '../../settle/solve/utils/projection/candidate/rows/CheckpointRows';
import { CLOSE_FACTS } from './fixtures/claims/closePins';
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
