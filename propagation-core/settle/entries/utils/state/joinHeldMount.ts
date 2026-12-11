import type { SettledOutcome } from '../../../types/engineContract/operationOutcome';

/**
 * Join a held mount with the first outcome published after it, as one publication (attachEngineBinding.ts): every
 * lifetime the mount began arrives, with the reading at the operation's boundary; the operation's lists follow it, and
 * a source change or misfit notice the operation lists replaces the mount's for that lifetime; reports keep their
 * order, the mount's first.
 * @param mount - The held mount's outcome.
 * @param outcome - The operation's settled outcome.
 * @returns The joined outcome.
 */
export function joinHeldMount(mount: SettledOutcome, outcome: SettledOutcome): SettledOutcome {
  const sourced = new Set(outcome.sourceChanges.map(({ ref }) => ref));
  const noticed = new Set(outcome.misfitNotices.map(({ ref }) => ref));
  return {
    ...outcome, boundary: 'final', arrivals: [...mount.arrivals, ...outcome.arrivals],
    sourceChanges: [...mount.sourceChanges.filter(({ ref }) => !sourced.has(ref)), ...outcome.sourceChanges],
    misfitNotices: [...mount.misfitNotices.filter(({ ref }) => !noticed.has(ref)), ...outcome.misfitNotices],
    reports: [...mount.reports, ...outcome.reports],
  };
}
