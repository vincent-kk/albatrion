import { joinPointer } from '@/schema-form/helpers/jsonPointer';

import type { SolvedView } from '../../../../settle/types/solvedState';
import type { FieldSource } from '../../../../settle/types/sourceState';
import { runScene } from '../corpus/runScene';
import type { CorpusScene } from '../corpus/types';
import { readPointer } from '../journal/observeJournal';
import { disarmEngineProbe, engineProbe } from '../probe/engineProbe';

/** What design 4 scene d records for one corpus scene. */
export interface TerminalObservation {
  /** Slots where `view.terminalSources` and the live readings' `terminalSource` disagree. */
  readonly differences: string[];
  /** Entries compared, so that an empty comparison is visible. */
  readonly entries: number;
  /** Per Solve and per operation, what the sampled addresses hold, as text. */
  readonly samples: string[];
}

/** Options of one observation. */
export interface TerminalOptions {
  /** Pointers whose staged payload, liveness, committed source and reading are recorded. */
  readonly sampled?: readonly string[];
  /** Changes the expected map before comparison, for a mutation run. */
  readonly editExpected?: (expected: Map<string, unknown>) => void;
}

/** JSON text that keeps `undefined` visible. */
const show = (value: unknown): string =>
  value === undefined ? 'absent' : JSON.stringify(value);

/** Content of a stored source without its binding metadata. */
const showSource = (source: FieldSource | undefined): string =>
  source === undefined
    ? 'absent'
    : show({
        storage: source.storage ?? 'whole',
        rawContainer: source.rawContainer,
        object: source.object,
        value: source.value,
      });

/**
 * The map design 4 section 2.4 says `view.terminalSources` already is: the payload of every
 * live reading that carries one, by its slot.
 * @param view - A completed view
 * @returns Payload records by slot, in walk order
 */
export function readTerminalReadings(view: SolvedView): Map<string, unknown> {
  const expected = new Map<string, unknown>();
  for (const reading of view.fields.values())
    if (reading.terminalSource && reading.slot !== undefined)
      expected.set(reading.slot, reading.terminalSource);
  return expected;
}

/**
 * Scene d's probe: after every Solve compare `view.terminalSources` with the live readings'
 * payloads by slot (the same record object), and record the sampled addresses.
 * @param scene - Corpus scene to run
 * @param options - Sampled addresses and an optional mutation of the expected map
 * @returns The differences, the entries compared and the samples
 */
export async function observeTerminal(
  scene: CorpusScene,
  options: TerminalOptions = {},
): Promise<TerminalObservation> {
  const sampled = options.sampled ?? [];
  const observation = {
    differences: [] as string[],
    entries: 0,
    samples: [] as string[],
  };
  let step = '';
  let solveInStep = 0;
  let operationInStep = 0;
  engineProbe.onSolve = ({ result }) => {
    const at = `${step} solve ${++solveInStep}`;
    if (result.kind !== 'solved') {
      observation.samples.push(`${at} ends in ${result.kind}`);
      return;
    }
    const { view } = result;
    const expected = readTerminalReadings(view);
    options.editExpected?.(expected);
    const actual = view.terminalSources ?? new Map<string, unknown>();
    for (const slot of new Set([...expected.keys(), ...actual.keys()])) {
      observation.entries++;
      if (!Object.is(expected.get(slot), actual.get(slot)))
        observation.differences.push(
          `${at} slot ${slot}: readings ${show(expected.get(slot))}, view ${show(actual.get(slot))}`,
        );
    }
    const live = new Set<string>();
    for (const reading of view.fields.values()) {
      const pointer = readPointer(reading) || '/';
      if (!sampled.includes(pointer)) continue;
      live.add(pointer);
      const staged =
        reading.slot === undefined
          ? undefined
          : view.terminalSources?.get(reading.slot);
      observation.samples.push(
        `${at} ${pointer} live, strategy ${reading.strategy}, staged ${show(staged)}${reading.isMisfit ? ', misfit' : ''}`,
      );
    }
    for (const pointer of sampled)
      if (!live.has(pointer))
        observation.samples.push(`${at} ${pointer} not live`);
  };
  engineProbe.onOperation = (state) => {
    const at = `${step} operation ${++operationInStep}`;
    for (const pointer of sampled) {
      let source: FieldSource | undefined;
      for (const candidate of state.sources.values())
        if ((joinPointer(candidate.path.map(String)) || '/') === pointer)
          source = candidate;
      let committed;
      for (const reading of state.baseline.fields.values())
        if ((readPointer(reading) || '/') === pointer) committed = reading;
      observation.samples.push(
        `${at} ${pointer} source ${showSource(source)}, committed ${committed ? `${committed.strategy}${committed.isMisfit ? ' misfit' : ''} terminalSource ${show(committed.terminalSource)} output ${show(committed.output)}` : 'absent'}`,
      );
    }
  };
  try {
    await runScene(
      scene,
      (next) => {
        step = next;
        solveInStep = 0;
        operationInStep = 0;
      },
      (root, settled) =>
        observation.samples.push(
          `${settled} inactiveValues ${show(Reflect.get(root, 'inactiveValues'))}`,
        ),
    );
  } finally {
    disarmEngineProbe();
  }
  return observation;
}
