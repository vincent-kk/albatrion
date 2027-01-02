import type { RefObject } from 'react';

import type { FormHandle } from '../../../../src';
import type { Cell, MarkedFields, TypingMatrix, Verdict } from '../types';
import { compareProbe } from './compareProbe';
import { compositionStates } from './compositionStates';
import { holdFrames as holdAnimationFrames } from './holdFrames';
import { markFields } from './markFields';
import { probeCell } from './probeCell';
import { runAct } from './runAct';

/**
 * Bind the serializable catalogue to the selected, committed Form.
 * @param root - The instrument root containing the current fixture.
 * @param form - React-managed handle for the selected cell.
 * @param cells - Public step data for every fixture.
 * @param cell - Selected cell, or undefined at the index.
 * @param errors - Console errors captured during the mounted cell.
 * @returns The driver API with per-mount marks and verdicts.
 */
export function createMatrix(
  root: HTMLElement,
  form: RefObject<FormHandle | null>,
  cells: readonly Cell[],
  cell: Cell | undefined,
  errors: readonly string[],
): TypingMatrix {
  let marked: MarkedFields | undefined;
  let release: (() => Promise<void>) | undefined;
  const verdicts = new Map<number, Verdict>();
  const probe = () => probeCell(root, form.current, cell, marked, errors);
  return {
    cells,
    selectedCell: cell?.id ?? null,
    probe,
    compositionStates,
    mark() {
      marked = markFields(root, form.current, cell);
    },
    act(name) {
      if (!form.current || !cell)
        throw new Error('Select a matrix cell before invoking an act');
      runAct(form.current, root, name);
    },
    holdFrames() {
      const browserWindow = root.ownerDocument.defaultView;
      if (!browserWindow || release)
        throw new Error('Frame hold needs a live window with no pending hold');
      release = holdAnimationFrames(browserWindow);
    },
    async releaseFrames() {
      const resume = release;
      release = undefined;
      await resume?.();
    },
    check(index) {
      const step = cell?.steps[index];
      if (step?.step !== 'check')
        throw new RangeError(
          `Step ${index} is not a check in ${cell?.id ?? 'the index'}`,
        );
      const snapshot = probe();
      const { label, basis, expectation } = step;
      const result = { index, label, basis };
      if (!expectation) {
        verdicts.set(index, {
          ...result,
          status: 'observation',
          probe: snapshot,
        });
        return [];
      }
      const mismatches = compareProbe(snapshot, expectation);
      verdicts.set(
        index,
        mismatches.length > 0
          ? { ...result, status: 'fail', mismatches }
          : { ...result, status: 'pass' },
      );
      return mismatches;
    },
    verdict() {
      return [...verdicts.values()].sort((a, b) => a.index - b.index);
    },
  };
}
