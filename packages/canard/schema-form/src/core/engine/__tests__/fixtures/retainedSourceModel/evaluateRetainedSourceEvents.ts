import { Y } from '../retainedSourceModelCases';
import type { Channel, Event, Source } from '../retainedSourceModelCases';

/** Interpret settlement events before constructing any product call. */
export const evaluateRetainedSourceEvents = (
  initial: Map<Channel, Source>,
  events: readonly Event[],
): Record<string, Source> => {
  const selected = new Map(initial);
  for (const event of events)
    switch (event.kind) {
      case 'name':
        selected.set(event.channel, event.value);
        break;
      case 'fill':
        selected.delete(event.channel);
        break;
      case 'resize':
        if (event.items === undefined) selected.delete(Y);
        else selected.set(Y, event.items);
        break;
      case 'close':
        if (event.policy === 'unset') selected.delete(Y);
        else if (event.policy !== 'keep') selected.set(Y, event.resolved);
        break;
    }
  return Object.fromEntries(selected);
};
