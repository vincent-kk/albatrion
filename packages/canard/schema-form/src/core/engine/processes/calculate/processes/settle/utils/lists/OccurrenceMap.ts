import type { State } from '../../../../structures/state/types/state';
import type { WorkMap } from '../../../../structures/state/types/workList';

/** The occurrences a step of the settlement has to handle, each with a value (`WorkMap`). */
export class OccurrenceMap<Value>
  extends Map<number, Value>
  implements WorkMap<Value>
{
  holds(state: State, id: number): boolean {
    return this.has(id) && !state.work.endedOccurrences.has(id);
  }

  /** Let another occurrence wait with the value of one that is about to end. */
  move(from: number, to: number): void {
    // An entry can hold undefined, which the value alone would not tell from none.
    if (this.has(from)) this.set(to, this.get(from)!);
    this.delete(from);
  }

  /** Take every entry off and handle each at its turn. */
  takeEach<Context>(
    state: State,
    handle: (state: State, id: number, value: Value, context: Context) => void,
    context: Context,
  ): void {
    const { endedOccurrences } = state.work;
    for (const [id, value] of this) {
      this.delete(id);
      if (!endedOccurrences.has(id)) handle(state, id, value, context);
    }
  }
}
