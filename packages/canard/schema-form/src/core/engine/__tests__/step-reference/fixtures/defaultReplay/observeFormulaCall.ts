import { replayObserver } from './defaultReplayObserver';

/**
 * Record the concrete address when its expression is actually called.
 * @param pointer - Data address of the selected formula
 * @returns Nothing. The count remains independent of the value judge.
 */
export function observeFormulaCall(pointer: string): void {
  replayObserver.current?.formulaCalls?.push(pointer);
}
