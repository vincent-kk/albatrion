import { encodeReplayData } from './encodeReplayData';
import type {
  ReplayChoice,
  ReplayDetails,
  ReplayFrame,
  ReplayView,
} from './types';

/** Per-mounted-run state, armed only by the replay entry. */
export const replayObserver: {
  current?: {
    frames: ReplayFrame[];
    identities: WeakMap<object, number>;
    next: number;
  };
} = {};

/** Record one interpreter boundary while the producer's view is still available. */
export function observeReplay(
  stage: string,
  view: ReplayView | undefined,
  choice: ReplayChoice | undefined,
  marks: ReadonlySet<number>,
  ledger: unknown,
  refusedDefaults: ReadonlySet<number>,
  refusedDeclarations: ReadonlySet<string>,
  warnings: unknown,
  failures: unknown,
  details: ReplayDetails,
): void {
  const observer = replayObserver.current;
  if (!observer) throw new Error('Replay observer is not armed');
  const readings = view ? [...view.fields.values()] : [];
  const seen = new Map<object, number>();
  const value = (item: unknown) =>
    encodeReplayData(
      item,
      (reference) => {
        const known = observer.identities.get(reference);
        if (known !== undefined) return known;
        const next = observer.next++;
        observer.identities.set(reference, next);
        return next;
      },
      seen,
    );
  observer.frames.push({
    stage,
    target: choice && {
      address: { ...choice.target, path: choice.target.path?.slice() },
      mode: choice.mode,
      slot: choice.origin.slot,
      rule: encodeReplayData(choice.origin.rule),
    },
    mark: [[...marks], details.installedMarks],
    alias: [
      value(view?.output),
      value(choice?.value),
      value(choice?.origin.initial),
      readings.map((field) => [
        value(field.value),
        value(field.localOutput),
        value(field.output),
        value(field.layoutSource),
        value(field.terminalSource?.value),
      ]),
    ],
    charge: encodeReplayData(ledger),
    refusal: [
      [...refusedDefaults],
      [...refusedDeclarations],
      choice?.origin.recursiveInputRefusal?.slice(),
    ],
    report: encodeReplayData([
      warnings,
      failures,
      details.budget,
      details.reports,
    ]),
    order: {
      checkpoint: details.checkpoint,
      restoredFirst:
        details.first === undefined
          ? undefined
          : details.view === details.first,
      load: encodeReplayData(details.load),
      readings: readings.map((field) => [
        field.instance,
        field.parent,
        field.slot,
        field.template,
        field.path.slice(),
        field.rank.slice(),
        field.types.slice(),
        field.strategy,
        encodeReplayData(field.flags),
        field.isMisfit,
      ]),
    },
  });
}
