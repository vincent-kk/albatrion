import { replayObserver } from './defaultReplayObserver';

/**
 * Record a fixed sweep that actually substituted a held formula.
 * @param pointer - Concrete output address of the certified formula
 * @param prior - Argument references from the selected predecessor cell
 * @param current - Argument tuple proved at the current sweep boundary
 * @returns Nothing. These observations count work only.
 */
export function observeHeldFormula(pointer: string, prior: readonly unknown[], current: unknown): void {
  const observer = replayObserver.current;
  observer?.heldFormulas?.push(pointer);
  if (Array.isArray(current) && current.some((value, index) => !Object.is(value, prior[index])))
    observer?.heldFormulaArgumentChanges?.push(pointer);
}
