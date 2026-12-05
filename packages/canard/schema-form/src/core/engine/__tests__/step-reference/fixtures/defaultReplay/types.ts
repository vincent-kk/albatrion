import type { AuthoredSchema } from '../../../../types/jsonSchema';

/** A mounted operation under replay, with optional suppressed automatic writes. */
export interface ReplayScene {
  schema: AuthoredSchema;
  value: unknown;
  disableAutomaticWrites?: boolean;
}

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
}

/** An immutable view or an operation's diagnostic publication. */
export interface ReplayView {
  output: unknown;
  fields: ReadonlyMap<number, ReplayReading>;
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
  target: unknown;
  mark: unknown;
  alias: unknown;
  charge: unknown;
  refusal: unknown;
  report: unknown;
  order: unknown;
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
