import type { JSONSchema } from '../../../src';

/** Selects a built-in input mode or the story's value-driven input. */
export type InputKind = 'uncontrolled' | 'controlled' | 'builtin-controlled';

/** A leaf field's rendered handle is its JSON Pointer. */
export type FieldHandle = `/${string}`;

/** Public operations that the fixture can perform without stealing focus. */
export type ActName =
  | 'unshift'
  | 'removeOther'
  | 'move'
  | 'writeEqual'
  | 'writeOther'
  | 'reset';

/** Keys whose native browser behavior is part of the instrument. */
export type PressKey =
  | 'Tab'
  | 'Shift+Tab'
  | 'ArrowLeft'
  | 'ArrowRight'
  | 'Home'
  | 'End'
  | 'Backspace'
  | 'ControlOrMeta+a'
  | 'Enter';

/** Browser and public Form state at one checkpoint. Map entries use field handles. */
export interface Probe {
  focused: FieldHandle | null;
  sameAsMarked: boolean;
  selectionStart: number | null;
  selectionEnd: number | null;
  texts: Record<string, string | null>;
  readings: Record<string, unknown>;
  sources: Record<string, unknown>;
  touched: Record<string, boolean | null>;
  active: Record<string, boolean>;
  visible: Record<string, boolean>;
  readOnly: Record<string, boolean | null>;
  disabled: Record<string, boolean | null>;
  sameElements: Record<string, boolean>;
  sameNodes: Record<string, boolean>;
  minLengths: Record<string, number | null>;
  badInput: Record<string, boolean | null>;
  value: unknown;
  errors: readonly string[];
}

/** A decided contract can compare any subset of the probe and its field maps. */
export type Expectation = Partial<Probe>;

/** The decided item or bridge clause that governs a check. */
export type Basis =
  | 'Delivery'
  | 'Input refresh'
  | 'Reset'
  | 'No draft in the engine'
  | 'A change of node type is a new field'
  | 'What a field is follows the fragments selected now'
  | 'Declaration order'
  | 'Derived'
  | 'Step model'
  | 'Departure'
  | 'Visible and active'
  | 'Kept values at an inactive address'
  | 'FieldInputBridge DETAIL — GOAL-061 / WRITE-083'
  | 'undecided';

/** All indices passed to check are zero-based indices in a cell's steps array. */
export type CheckStep = {
  step: 'check';
  label: string;
} & (
  | { basis: 'undecided'; expectation: null }
  | { basis: Exclude<Basis, 'undecided'>; expectation: Expectation }
);

/** Real input actions are data. Compose commits text at the current selection. */
export type Step =
  | { step: 'focus'; handle: FieldHandle }
  | { step: 'type'; text: string }
  | { step: 'press'; key: PressKey }
  | { step: 'caret'; offset: number }
  | { step: 'compose'; text: string }
  | { step: 'frame' }
  | { step: 'holdFrames' }
  | { step: 'releaseFrames' }
  | { step: 'mark' }
  | { step: 'act'; name: ActName }
  | CheckStep;

/** Serializable catalogue entry read by either driver. */
export interface Cell {
  id: string;
  title: string;
  kind: InputKind;
  handles: readonly FieldHandle[];
  steps: readonly Step[];
}

/** The form setup is used only by the story and is omitted from the public catalogue. */
export interface CellFixture {
  cell: Cell;
  schema: JSONSchema;
  defaultValue: Record<string, unknown>;
}

/** Values captured together so two browser drivers can report identical diagnostics. */
export interface Mismatch {
  path: string;
  expected: unknown;
  actual: unknown;
}

/** Checks without a decision retain the complete probe instead of asserting it. */
export type Verdict = { index: number; label: string; basis: Basis } & (
  | { status: 'pass' }
  | { status: 'fail'; mismatches: Mismatch[] }
  | { status: 'observation'; probe: Probe }
);

/** Interface shared by ordinary Storybook and the Chromium play. */
export interface TypingMatrix {
  readonly cells: readonly Cell[];
  readonly selectedCell: string | null;
  probe(): Probe;
  mark(): void;
  act(name: ActName): void;
  /** Hold callbacks requested during a real-input burst. */
  holdFrames(): void;
  /** Deliver held callbacks on the next native frame. */
  releaseFrames(): Promise<void>;
  /** Derive the cumulative IME drafts from the final text in a compose step. */
  compositionStates(text: string): readonly string[];
  check(index: number): Mismatch[];
  verdict(): Verdict[];
}

/** Mark native and public field identity independently of React renders. */
export type MarkedFields = {
  focused: Element | null;
  elements: Map<FieldHandle, HTMLInputElement>;
  nodes: Map<FieldHandle, object>;
};

declare global {
  interface Window {
    /** Story-owned instrumentation, available after the selected fixture commits. */
    __typingMatrix?: TypingMatrix;
  }
}
