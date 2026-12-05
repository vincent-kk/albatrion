import type { replayObserver } from '../defaultReplayObserver';
import type { ReplayScene, ReplayView } from '../types';

/**
 * Select raw views from the requested stage in reverse operation order.
 * @param late - Observer's uninterpreted references from the replay
 * @param stage - Stage whose first observation was deferred until close
 * @returns Stage views, before any read of their fields.
 */
export function readLateStageViews(
  late: NonNullable<NonNullable<typeof replayObserver.current>['late']>,
  stage: NonNullable<ReplayScene['lateStage']>,
): ReplayView[] {
  if (stage !== 'published')
    return late.stages.filter((entry) => entry.stage === stage).map(({ view }) => view).reverse();
  return late.outcomes.flatMap((outcome) => {
    const published = Reflect.get(outcome, 'published');
    const fields = published && Reflect.get(published, 'fields');
    return late.views.filter((view) => view.fields === fields);
  }).reverse();
}
