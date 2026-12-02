import { expect, waitFor } from 'storybook/test';

import type { MatrixRoot } from '../components/TypingMatrixPage';
import { holdFrames } from './holdFrames';
import { playStep } from './playStep';

/**
 * Run every cell through one interpreter and report all verdicts before asserting.
 * @param canvas - Storybook's current render container.
 */
export async function playMatrix(canvas: HTMLElement): Promise<void> {
  const root = canvas.querySelector<MatrixRoot>('[data-typing-matrix]');
  const cells = window.__typingMatrix?.cells;
  if (!root || !cells?.length)
    throw new Error('Typing matrix catalogue is not mounted');
  const browser = await import('vitest/browser');
  const failures: unknown[] = [];
  for (const cell of cells) {
    root.selectCell?.(cell.id);
    await waitFor(() =>
      expect(window.__typingMatrix?.selectedCell).toBe(cell.id),
    );
    const matrix = window.__typingMatrix;
    if (!matrix) throw new Error('Typing matrix is not mounted');

    const timingSensitive =
      cell.id.startsWith('two-blurs-') || cell.id.startsWith('blur-reset-');
    let releaseFrames: (() => Promise<void>) | undefined;
    try {
      for (const [index, step] of cell.steps.entries()) {
        try {
          if (timingSensitive && step.step === 'frame') {
            if (releaseFrames) {
              await releaseFrames();
              releaseFrames = undefined;
            } else {
              await playStep(step, index, root, matrix, browser);
              releaseFrames = holdFrames(window);
            }
          } else await playStep(step, index, root, matrix, browser);
        } catch (error) {
          const failure = { cell: cell.id, index, step, error: String(error) };
          failures.push(failure);
          console.info('[typing-matrix-driver]', JSON.stringify(failure));
          break;
        }
      }
    } finally {
      await releaseFrames?.();
    }

    const verdicts = matrix.verdict();
    console.info(
      '[typing-matrix]',
      JSON.stringify({ cell: cell.id, verdicts }),
    );
    failures.push(
      ...verdicts
        .filter(({ status }) => status === 'fail')
        .map((verdict) => ({ cell: cell.id, ...verdict })),
    );
  }
  await expect(failures).toEqual([]);
}
