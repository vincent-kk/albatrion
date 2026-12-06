import { captureReplayProperties } from './captureReplayProperties';
import type { replayObserver } from './defaultReplayObserver';
import type { ReplayScene } from './types';
import { readLateReadingIdentities } from './utils/readLateReadingIdentities';
import { readLateStageViews } from './utils/readLateStageViews';

/**
 * First observe the retained versions in reverse after the last boundary.
 * @param observer - Recorder containing untouched references from the run
 * @param paths - Fields sampled before the full committed outcome is read
 * @param stage - Specific interpretation boundary to open before the ordinary trace
 * @returns Values, a cross-version identity matrix and actual predecessor references.
 */
export function readLateReplay(
  observer: NonNullable<typeof replayObserver.current>,
  paths: readonly string[],
  stage?: ReplayScene['lateStage'],
) {
  const late = observer.late;
  if (!late) throw new Error('Missing late replay');
  const ids = new Map<object, number>();
  const identity = (value: unknown) => {
    if (typeof value !== 'object' || value === null) return undefined;
    if (!ids.has(value)) ids.set(value, ids.size);
    return ids.get(value);
  };
  const reverse = late.views.slice().reverse();
  const stageViews = stage && readLateStageViews(late, stage);
  const samples = stageViews && stageViews.map((view) => {
    late.readingStage = late.borrowed;
    try { return readLateReadingIdentities(view, paths, identity); }
    finally { late.readingStage = undefined; }
  });
  const matrix = reverse.map((view) => readLateReadingIdentities(view, paths, identity));
  const again = reverse.map((view) => readLateReadingIdentities(view, paths, identity));
  const capture = (value: object) => captureReplayProperties(value, observer.authored, observer.compiled, observer.references, 'labelled');
  const edges = late.edges.map(({ previous, result, kind }) => [kind, identity(previous), identity(result)]);
  const edgeFields = late.edges.map(({ previous, result, kind }) => [kind, identity(previous.fields), identity(result?.fields)]);
  const published = late.outcomes.map((outcome) => {
    const view = Reflect.get(outcome, 'published');
    return identity(view && Reflect.get(view, 'fields'));
  });
  return {
    matrix, again, edges, edgeFields, published,
    ...(stageViews && { samples, stageViews: stageViews.map(capture) }),
    views: reverse.map(capture), outcomes: late.outcomes.map(capture),
  };
}
