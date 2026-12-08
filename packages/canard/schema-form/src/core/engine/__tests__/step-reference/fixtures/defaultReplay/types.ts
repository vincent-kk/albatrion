import type { AuthoredSchema } from '../../../../types/jsonSchema';
import type { Validator } from '../../../../validation';
import type { ReplayProperties } from './captureReplayProperties';
import type { ExtendedReplayOperation } from './runExtendedReplayOperation';

/** A mounted operation under replay, with optional suppressed automatic writes. */
export interface ReplayScene {
  schema: AuthoredSchema;
  value: unknown;
  disableAutomaticWrites?: boolean;
  context?: Readonly<Record<string, unknown>>;
  validator?: Validator;
  recordOperationErrors?: boolean;
  observeFormulaCalls?: true;
  observeHeldFormulas?: true;
  /** Public node flags and output to read at these paths after each operation. */
  nodeObservationPaths?: readonly string[];
  latePaths?: readonly string[];
  lateStage?: 'fill' | 'diagnostic' | 'published';
  mount?: false;
  operations?: readonly ReplayOperation[];
}

/** One operation after mount, applied to both independently mounted forms. */
export type ReplayOperation =
  | ExtendedReplayOperation
  | { readonly kind: 'write'; readonly path: string; readonly value: unknown; readonly merge?: boolean }
  | { readonly kind: 'context'; readonly value: Readonly<Record<string, unknown>> }
  | { readonly kind: 'reset'; readonly path: string }
  | { readonly kind: 'push'; readonly path: string; readonly value: unknown }
  | { readonly kind: 'pop' | 'clear'; readonly path: string }
  | { readonly kind: 'insert'; readonly path: string; readonly index: number; readonly value: unknown }
  | { readonly kind: 'update'; readonly path: string; readonly index: number; readonly value: unknown }
  | { readonly kind: 'remove'; readonly path: string; readonly index: number }
  | { readonly kind: 'move'; readonly path: string; readonly from: number; readonly to: number };

/** Only the solved-reading fields actually consumed by the comparison. */
export interface ReplayReading {
  instance: number;
  parent?: number;
  slot?: string;
  template: number;
  strategy: string;
  path: readonly (string | number)[];
  rank: readonly number[];
  types: readonly string[];
  flags: unknown;
  isMisfit?: boolean;
  value: unknown;
  localOutput?: unknown;
  output: unknown;
  layoutSource?: unknown;
  terminalSource?: { value: unknown };
  context: object;
  settings?: unknown;
  departure?: unknown;
  effectiveSchema?: unknown;
  selectedDeclarationIds?: readonly number[];
}

/** Context and lifetime identity associated with an ordered attachment. */
interface ReplayAttachment {
  context: object;
  rule: { instance: number };
}

/** An immutable view or an operation's diagnostic publication. */
export interface ReplayView {
  output: unknown;
  fields: ReadonlyMap<number, ReplayReading>;
  injects?: readonly ReplayAttachment[];
  resetInteraction?: readonly ReplayAttachment[];
  defaultPlaces?: readonly unknown[];
  latentDefaultPlaces?: readonly unknown[];
  defaultDependencies?: readonly unknown[];
}

/** An interpreter's chosen proposal at the moment it is returned. */
export interface ReplayChoice {
  target: { path?: readonly (string | number)[]; instance?: number };
  mode: string;
  value: unknown;
  origin: {
    slot: string;
    rule: unknown;
    initial?: unknown;
    recursiveInputRefusal?: readonly (string | number)[];
  };
}

/** Named trace channels matched independently, in emission order. */
export interface ReplayFrame {
  stage: string;
  target: {
    address: ReplayChoice['target'];
    mode: string;
    slot: string;
    rule: unknown;
  } | undefined;
  mark: unknown;
  alias: unknown;
  charge: unknown;
  refusal: unknown;
  report: unknown;
  order: unknown;
  injects: unknown;
  resetInteraction: unknown;
  settings: unknown;
  effectiveSchema: unknown;
  selectedDeclarationIds: unknown;
  defaultPlaces: unknown;
  latentDefaultPlaces: unknown;
  defaultDependencies: unknown;
  properties?: ReplayProperties;
}

/** Commit information only available after the interpreter chooses its checkpoint. */
export interface ReplayDetails {
  budget?: unknown;
  checkpoint?: string;
  view?: ReplayView;
  first?: ReplayView;
  installedMarks?: readonly number[];
  load?: unknown;
  reports?: unknown;
}
