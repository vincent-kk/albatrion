import { captureReplayProperties } from './captureReplayProperties';
import type { replayObserver } from './defaultReplayObserver';
import { encodeReplayStructure } from './encodeReplayStructure';
import type { ReplayScene } from './types';
import { readLateReadingParts } from './utils/readLateReadingParts';
import { readLateStageViews } from './utils/readLateStageViews';

/**
 * First observe the retained versions in reverse after the last boundary.
 * @param observer - Recorder containing untouched references from the run
 * @param paths - Fields sampled before the full committed outcome is read
 * @param stage - Specific interpretation boundary to open before the ordinary trace
 * @returns `compared`, judged against the frozen base: the readings by value, each inject context (and the field
 * context of a field with an inject) by its label among them (the authored handler's argument, invokeInject.ts:40), the
 * Solve kinds in order, and the views and outcomes by structure. `identities`, never compared with the base: every
 * part's label, read twice for the tip's own read-twice stability, and the predecessor and published fields labels
 * that scene preconditions read from the frozen run.
 */
export function readLateReplay(
  observer: NonNullable<typeof replayObserver.current>,
  paths: readonly string[],
  stage?: ReplayScene['lateStage'],
) {
  const late = observer.late;
  if (!late) throw new Error('Missing late replay');
  const labeller = () => {
    const ids = new Map<object, number>();
    return (value: unknown) => {
      if (typeof value !== 'object' || value === null) return undefined;
      if (!ids.has(value)) ids.set(value, ids.size);
      return ids.get(value);
    };
  };
  const identity = labeller();
  const handlerContext = labeller();
  type Parts = ReturnType<typeof readLateReadingParts>;
  const label = (rows: Parts[]) => rows.map((row) => row.map((parts) => parts?.map(identity)));
  const values = (rows: Parts[]) => rows.map((row) => row.map((parts) => {
    if (!parts) return undefined;
    const [field, inject, reset, context, ...data] = parts;
    // Labelled: the inject context, and the field context when the field has an inject, since the authored handler
    // receives it (invokeInject.ts:40). No handler receives a reset context, so it is compared by value.
    return [field !== undefined, handlerContext(inject), encodeReplayStructure(reset && Reflect.get(reset, 'dataPath')),
      reset !== undefined, inject === undefined ? context !== undefined : handlerContext(context),
      ...data.map((part) => encodeReplayStructure(part))];
  }));
  const reverse = late.views.slice().reverse();
  const stageViews = stage && readLateStageViews(late, stage);
  const samples = stageViews && stageViews.map((view) => {
    late.readingStage = late.borrowed;
    try { return readLateReadingParts(view, paths); }
    finally { late.readingStage = undefined; }
  });
  const matrix = reverse.map((view) => readLateReadingParts(view, paths));
  const again = reverse.map((view) => readLateReadingParts(view, paths));
  const capture = (value: object) => captureReplayProperties(value, observer.authored, observer.references);
  return {
    compared: {
      ...(samples && { samples: values(samples) }),
      matrix: values(matrix),
      edges: late.edges.map(({ kind }) => kind),
      ...(stageViews && { stageViews: stageViews.map(capture) }),
      views: reverse.map(capture), outcomes: late.outcomes.map(capture),
    },
    identities: {
      matrix: label(matrix), again: label(again),
      edgeFields: late.edges.map(({ previous, result, kind }) => [kind, identity(previous.fields), identity(result?.fields)]),
      published: late.outcomes.map((outcome) => {
        const view = Reflect.get(outcome, 'published');
        return identity(view && Reflect.get(view, 'fields'));
      }),
    },
  };
}
