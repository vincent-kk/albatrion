import type {} from '@vitest/browser-playwright';
import { userEvent } from 'storybook/test';

import type { PressKey, Step, TypingMatrix } from '../types';
import { findInput } from './findInput';

/** The browser context is installed only when Vitest owns the active Storybook canvas. */
type BrowserContext = typeof import('vitest/browser');

/** Real keyboard chords in the syntax accepted by the browser user-event adapter. */
const keys: Record<PressKey, string> = {
  Tab: '{Tab}',
  'Shift+Tab': '{Shift>}{Tab}{/Shift}',
  ArrowLeft: '{ArrowLeft}',
  ArrowRight: '{ArrowRight}',
  Home: '{Home}',
  End: '{End}',
  Backspace: '{Backspace}',
  'ControlOrMeta+a': '{ControlOrMeta>}a{/ControlOrMeta}',
  Enter: '{Enter}',
};

/**
 * Interpret one public step using the active native input as the keyboard target.
 * @param step - Interaction or check declared by the currently selected cell.
 * @param index - Zero-based position of the step inside that cell.
 * @param root - Element containing the cell's field handles.
 * @param matrix - Story API bound to that cell's committed Form.
 * @param browser - Vitest's Browser Mode context and real CDP input channel.
 */
export async function playStep(
  step: Step,
  index: number,
  root: HTMLElement,
  matrix: TypingMatrix,
  browser: BrowserContext,
): Promise<void> {
  // Native number drafts and select-all require the browser's keyboard.
  const typing = root.ownerDocument.activeElement?.matches(
    'input[type="number"]',
  )
    ? browser.userEvent
    : userEvent;
  switch (step.step) {
    case 'focus': {
      const input = findInput(root, step.handle);
      if (!input) throw new Error(`No input for handle ${step.handle}`);
      await browser.page.elementLocator(input).click();
      break;
    }
    case 'type':
      for (const key of step.text) await typing.keyboard(key);
      break;
    case 'press':
      await typing.keyboard(keys[step.key]);
      break;
    case 'caret':
      await userEvent.keyboard(`{Home}${'{ArrowRight}'.repeat(step.offset)}`);
      break;
    case 'compose': {
      const session = browser.cdp();
      for (const text of matrix.compositionStates(step.text)) {
        await session.send('Input.imeSetComposition', {
          text,
          selectionStart: text.length,
          selectionEnd: text.length,
        });
        await new Promise<void>((resolve) =>
          requestAnimationFrame(() => resolve()),
        );
      }
      await session.send('Input.insertText', { text: step.text });
      break;
    }
    case 'frame':
      await new Promise<void>((resolve) =>
        requestAnimationFrame(() => resolve()),
      );
      break;
    case 'holdFrames':
      matrix.holdFrames();
      break;
    case 'releaseFrames':
      await matrix.releaseFrames();
      break;
    case 'mark':
      matrix.mark();
      break;
    case 'act':
      matrix.act(step.name);
      break;
    case 'check':
      matrix.check(index);
      break;
  }
}
