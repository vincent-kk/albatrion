import type { ReplayReading } from '../types';
import type { CoverageRegister } from './CoverageRegister';

type Occurrence = {
  source: object;
  slot: string;
  path: readonly (string | number)[];
  parent: number | undefined;
  template: number;
  live: boolean;
  storage?: string;
  entry?: unknown;
  effective?: unknown;
  required?: boolean;
  branch?: boolean;
  raw?: unknown;
  held?: unknown;
  priorLiveStart: number;
  livePosition?: number;
  firstPublication?: boolean;
  provisional?: number;
  computation?: CoverageRegister;
  allocates?: boolean;
  instance?: number;
  reading?: ReplayReading & { readonly activeGatedBranches?: unknown };
};
type Span = readonly [
  predecessorPreorder: number,
  predecessorEnd: number,
  predecessorLive: number,
  predecessorLiveEnd: number,
  currentPreorder: number,
  currentEnd: number,
  currentLive: number,
];
export type SolveTrace = {
  before?: number;
  edits: Set<string>;
  paths: (readonly (string | number)[])[];
  explicitRepairs: readonly {
    readonly path: readonly (string | number)[];
    readonly decision?: string;
    readonly value?: unknown;
  }[];
  effects: (readonly (string | number)[])[];
  occurrences: Occurrence[];
  spans: Span[];
  live: number;
  published: Set<number>;
  syntheticBindings: (readonly (string | number)[])[];
  completes?: boolean;
  load?: boolean;
};
