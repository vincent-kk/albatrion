// Loaded by Storybook CSF; the Matrix export supplies both the iframe and the Chromium play.
import type { Meta, StoryObj } from '@storybook/react-vite';

import { isVitestBrowserMode } from '../components/play/isVitestBrowserMode';
import { skipPlay } from '../components/play/skipPlay';
import { TypingMatrixPage } from './typing-matrix/components/TypingMatrixPage';
import { playMatrix } from './typing-matrix/utils/playMatrix';

/** Storybook uses this title and the export name to derive the iframe ID. */
export default {
  title: 'Scenarios/Typing matrix',
  component: TypingMatrixPage,
} satisfies Meta<typeof TypingMatrixPage>;

/** One story renders the cell in the iframe URL; its browser play visits the entire catalogue. */
export const Matrix: StoryObj = {
  play: async ({ canvasElement, step }) => {
    if (!isVitestBrowserMode())
      return skipPlay(
        step,
        'Real key and IME automation runs in Vitest Browser Mode. Select a cell from the index to drive it in the iframe.',
      );
    await playMatrix(canvasElement);
  },
};
