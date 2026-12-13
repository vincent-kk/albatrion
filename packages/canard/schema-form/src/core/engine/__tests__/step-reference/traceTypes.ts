import type { Call, Value } from './types';

/** A path dependency witnessed while interpreting a rule. */
export interface Influence {
  /** Input output path of a gate, formula, or reacting field. */
  from: string;
  /** Target whose reading can be changed. */
  to: string;
}

/** One emitted injectTo write in a reaction layer. */
export interface Emission {
  /** Destination of the write. */
  path: string;
  /** Effective handler input path. */
  source: string;
  /** Authored rule producing the emission. */
  declaration: number;
  /** Proposed value, before merge and no-op handling. */
  value: Value;
}

/** One call of a flag expression at its host. */
export interface FlagCall {
  /** Host pointer the expression is resolved from. */
  path: string;
  /** Host lifetime. */
  instance: number;
  /** Authored location of the expression. */
  schemaPath: string;
  /** Values read at the expression's paths. */
  inputs: readonly Value[];
  /** The result, or absent when the call threw. */
  value?: boolean;
}

/** Evidence gathered at an actual Solve, default selection, or reaction layer. */
export type TraceEvent =
  | {
      /** Solve completed or exhausted a component. */
      kind: 'solve';
      /** Paths participating in the reference's cyclic components. */
      loopPaths: readonly string[];
      /** Cyclic paths whose component actually ran a sweep. */
      sweptLoopPaths: readonly string[];
      /** Formula writes that give a value to a field with no held source. */
      filledByFormula: readonly string[];
      /** Paths receiving different settings from two selected gate contributions. */
      conflictingGates: readonly string[];
      /** Gates and formulas whose inputs can affect another output. */
      influences: readonly Influence[];
      /** Reads of evaluated gates that can change an output projection. */
      gateInfluences: readonly Influence[];
    }
  | {
      /** Flag expressions called in one layout of a Solve whose layout binds any. */
      kind: 'flags';
      /** Calls in evaluation order; a reused result makes no call. */
      calls: readonly FlagCall[];
    }
  | {
      /** Recursive places admitted by a declaration in the current discovery layer. */
      kind: 'materialize';
      /** Current paths of the places whose demand spent a charge. */
      paths: readonly string[];
    }
  | {
      /** Default chosen before the next Solve. */
      kind: 'default';
      /** Output path filled by this default. */
      path: string;
      /** Eligible paths whose order was decided by text or array position. */
      orderPeers: readonly string[];
    }
  | {
      /** Ordered writes emitted by one injection layer. */
      kind: 'inject';
      /** Actual calls in invocation order, even when no writes are returned. */
      calls: readonly Call[];
      /** Concrete writes before application and no-op comparison. */
      writes: readonly Emission[];
      /** Effective load writes with protected entries restored. */
      appliedAtLoad?: readonly Emission[];
    };

/** Optional observer of settlement stages for claim tests. */
export type TraceListener = (event: TraceEvent) => void;
