import { evaluateRetainedSourceEvents } from './retainedSourceModel/evaluateRetainedSourceEvents';
import { getRetainedModelSource } from './retainedSourceModel/getRetainedModelSource';
import { getRetainedModelSteps } from './retainedSourceModel/getRetainedModelSteps';
import { HELD, Y, Z } from './retainedSourceModelCases';
import type { Case, Channel, Event, Source } from './retainedSourceModelCases';

/** Calculate the absolute exit result from initial values and model events. */
export const expectRetainedSourceEvents = (
  { shape, order, policy, timing, arrayInput }: Case,
  seed: number,
  steps = getRetainedModelSteps(order),
) => {
  const initial = new Map<Channel, Source>([
    [Y, getRetainedModelSource(shape, 'initial')],
    [Z, 'initial'],
  ]);
  if (shape === 'held') initial.set(HELD, 'held-initial');
  const items =
    arrayInput === 'empty'
      ? []
      : [arrayInput === 'sparse' ? undefined : 'y' + seed];
  const named: Event =
    shape === 'array'
      ? { kind: 'resize', items }
      : { kind: 'name', channel: Y, value: 'y' + seed };
  const fill: Event =
    shape === 'array' ? { kind: 'resize' } : { kind: 'fill', channel: Y };
  const events = steps.map<Event>((step) => (step === 'name' ? named : fill));
  if (shape === 'held' && steps.includes('name'))
    events.push({ kind: 'name', channel: HELD, value: 'held' + seed });
  events.push(
    { kind: 'name', channel: Z, value: 'last' },
    {
      kind: 'close',
      policy,
      resolved: getRetainedModelSource(shape, 'resolved'),
    },
  );
  const retained = evaluateRetainedSourceEvents(initial, events);
  if (shape !== 'array' || steps.at(-1) !== 'name' || !steps.includes('fill'))
    return retained;
  // A name in the closing wave writes to positions that never became live.
  if (timing === 'same wave') {
    if (policy !== 'unset') return { ...retained, [Y]: items };
    return {
      ...retained,
      ...Object.fromEntries(
        items.flatMap((item, index) =>
          item === undefined ? [] : [[Y + '/' + index, item]],
        ),
      ),
    };
  }
  // Positions installed in the preceding wave were live only during this operation.
  return policy === 'unset'
    ? retained
    : { ...retained, [Y]: items.map(() => undefined) };
};
