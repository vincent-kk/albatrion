import type { State } from '../../../../structures/state/types/state';
import { BudgetError } from './BudgetError';

/**
 * End an input that exceeds a limit. `operate` reports it and discards the whole input.
 * @param state - The state inside the input; records which limit ended it.
 * @param limit - The exceeded limit.
 * @throws BudgetError always.
 */
export function failSettlement(
  state: State,
  limit: NonNullable<State['work']['exceededLimit']>,
): never {
  state.work.exceededLimit = limit;
  throw new BudgetError();
}
