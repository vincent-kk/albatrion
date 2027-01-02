import { joinPointer } from '@/schema-form/helpers/jsonPointer';

import type { EngineObserver } from '../../../processes/calculate/__tests__/fixtures/engineObservers';
import { listLiveReadings } from '../../../processes/calculate/__tests__/fixtures/listLiveReadings';
import type { OccurrenceRef } from '../../../processes/calculate/structures/contract/types/calculator';
import type {
  Report,
  SettledOutcome,
} from '../../../processes/calculate/structures/contract/types/operationOutcome';
import { spellDetail } from './spellDetail';
import { isUnrelated } from './unrelatedData';

/** Name a lifetime; undefined for one of an unrelated field. */
type NameLifetime = (ref: OccurrenceRef | undefined) => string | undefined;

/**
 * Create an observer that writes down every list of each operation in its order. A lifetime is named by its address and
 * by when it was first met, since its number depends on how many fields the form has.
 * @param lines - Gains one line for each list that is not empty.
 * @returns The observer of one form.
 */
export function recordOperations(lines: string[]): EngineObserver {
  const numbers = new Map<OccurrenceRef, number>();
  return (engine, input) => {
    const before = readPaths(engine);
    return (outcome) => {
      if (outcome.kind !== 'settled')
        return void lines.push(outcome.kind + ' ' + outcome.path);
      const after = readPaths(engine);
      const name: NameLifetime = (ref) => {
        if (ref === undefined) return 'none';
        const path = after.get(ref) ?? before.get(ref) ?? '?';
        if (isUnrelated(path)) return undefined;
        if (!numbers.has(ref)) numbers.set(ref, numbers.size);
        return path + '@' + numbers.get(ref);
      };
      lines.push(input.kind + ' ' + outcome.boundary);
      for (const [label, list] of Object.entries(spellLists(outcome, name))) {
        const told = list.filter((entry) => entry !== undefined);
        if (told.length) lines.push(label + ' ' + told.join(' '));
      }
    };
  };
}

/** Read the address of every live lifetime. */
const readPaths = (engine: Parameters<EngineObserver>[0]) =>
  new Map(listLiveReadings(engine).map(({ ref, path }) => [ref, path]));

/** Spell the lists of an outcome. The contract gives two of them no order, so those are sorted. */
function spellLists(
  outcome: SettledOutcome,
  name: NameLifetime,
): Record<string, readonly (string | undefined)[]> {
  /** Spell an entry about one lifetime with what else it says. */
  const tell = (ref: OccurrenceRef, ...rest: readonly unknown[]) => {
    const named = name(ref);
    return named && [named, ...rest.map(spellDetail)].join(':');
  };
  return {
    departures: outcome.departures.map(({ ref, original }) =>
      tell(ref, original),
    ),
    arrivals: outcome.arrivals.map(name),
    reloads: outcome.reloads.map(name),
    relocations: outcome.relocations
      .map(({ ref, previousSegments }) => tell(ref, previousSegments))
      .sort(),
    readingChanges: outcome.readingChanges.map(name),
    inactiveChanges: outcome.inactiveChanges.map(name),
    sourceChanges: outcome.sourceChanges
      .map(({ ref, attribution }) => tell(ref, attribution))
      .sort(),
    misfits: outcome.misfitNotices.map(({ ref, origin, refused }) =>
      tell(ref, origin, refused),
    ),
    touches: outcome.touches.map(
      ({ segments, isWhole, writer }) =>
        joinPointer(segments.map(String)) + ':' + isWhole + ':' + writer,
    ),
    reports: outcome.reports.map(spellReport),
    resets: (outcome.interactionResets?.refs ?? []).map(name),
    results: [outcome.emission, outcome.verbResult].map(
      (result) => result && spellDetail(result.value),
    ),
  };
}

/** Spell a report by its kind and its addresses. */
const spellReport = (report: Report): string =>
  [
    report.kind,
    'path' in report && report.path,
    'host' in report && report.host.path,
    'schemaPath' in report && report.schemaPath,
    'targetPath' in report && report.targetPath,
    'participants' in report && report.participants.map(({ path }) => path),
  ]
    .filter(Boolean)
    .join(':');
