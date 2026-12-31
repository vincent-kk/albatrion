import type { Dictionary, Fn, Nullable, Optional } from '@aileron/declare';

import type {
  FormErrorLevel,
  FormWarningCode,
  JSONSchemaErrorCode,
} from '@/schema-form/errors';

import type { InputCount } from '../../../foundations/utils/cache/inputMemo';
import type { GateWays, BlueprintNode, SchemaFragment } from './node';
import type { SchemaResourceIndex } from './references';
import type { BlueprintSchema } from './schema';

/** Renderer-independent diagnostic data suitable for an optional collector. */
export interface BlueprintDiagnostic {
  /** Group-qualified error or warning code. */
  readonly code: JSONSchemaErrorCode | FormWarningCode;
  /** Whether the record prevents construction or advises a consumer. */
  readonly level: FormErrorLevel;
  /** Authored offending location. */
  readonly schemaPath: string;
  /** Code-specific discriminating values. */
  readonly details: Readonly<Dictionary<unknown>>;
}

/** Immutable result of analyzing one authored root. */
export interface Blueprint {
  /**
   * Independent absence proofs over every authored position declaration collection reaches. Each only saves work for a form of n fields:
   * `isBranchless` the owners of n + 1 declarations, and the other two together a walk over n + 1 nodes. `hasWatch` saves as many
   * questions again when the form is published.
   */
  readonly capabilities: {
    /** No disjunction, if, discriminator or active control was reached. */
    readonly isBranchless: boolean;
    /** At least one supported control was authored as an expression string. */
    readonly hasExpressions: boolean;
    /** A watch declaration exists, including an empty authored list. */
    readonly hasWatch: boolean;
  };
  /** Renderer predicates retained by identity for runtime schema merging. */
  readonly isAtomic?: BlueprintOptions['isAtomic'];
  /** The authored root itself, or its copy without the settings authored as `undefined`; analysis never mutates it. */
  readonly schema: BlueprintSchema;
  /** Resource index retained when analysis needs it, for later validation routing. */
  readonly resourceIndex?: SchemaResourceIndex;
  /** Root template. */
  readonly root: BlueprintNode;
  /** Templates indexed by id. Finite for finite data; grows when a reader asks for a deferred layout or makes a template again. */
  readonly nodes: readonly BlueprintNode[];
  /** Fragments indexed by id; grows with the templates. */
  readonly fragments: readonly SchemaFragment[];
  /** Compiled authored expressions with relative dependencies for per-edge rebinding. */
  readonly expressions: readonly BlueprintExpression[];
  /** The conditions of declarations with several ways, by what they ask; grows with the templates (`joinGates`). */
  readonly gateWays: Map<string, GateWays>;
  /** The inputs of the forms that use it, which tell what is kept for them what to forget (`InputMemo`). */
  readonly inputs: InputCount;
}

/** Primitive literal whose strict comparison can be indexed without execution. */
export type EqualityLiteral = Nullable<string | number | boolean>;

/** A compiled expression never executed during schema analysis. */
export interface BlueprintExpression {
  /** Original expression position used in compilation diagnostics. */
  readonly schemaPath: string;
  /** Relative or absolute authored paths, without a first-host rewrite. */
  readonly dependencies: readonly string[];
  /** Whole-expression strict comparisons proven without executing authored code. */
  readonly equality?: { readonly literals: readonly EqualityLiteral[] };
  /** Pure compiled callable; execution belongs to settlement, never blueprint. */
  readonly evaluate: Fn<[dependencies: any[]], any>;
  /** Set where the call can change a list or an object among its dependencies; the caller gives it copies. */
  readonly mayWriteArguments?: true;
}

/** Caller-owned cached result keyed by schema and renderer predicate identity. */
export interface BlueprintCacheEntry {
  /** Terminal predicate identity used to construct the result. */
  readonly isTerminal: BlueprintOptions['isTerminal'];
  /** Atomic predicate identity used for effective-schema consistency. */
  readonly isAtomic: BlueprintOptions['isAtomic'];
  /** Completed immutable analysis. */
  readonly blueprint: Blueprint;
  /** Lazy warning records reused across distinct consumers; absent before the first request. */
  diagnostics?: readonly BlueprintDiagnostic[];
  /** Consumers already served without retaining their lifetime. */
  readonly collectors: WeakSet<NonNullable<BlueprintOptions['collect']>>;
}

/** Explicit dependencies and diagnostics; no process-global cache is used. */
export interface BlueprintOptions {
  /** Return a renderer's terminal decision; undefined leaves earlier hints intact. */
  readonly isTerminal?: Fn<[schema: BlueprintSchema], Optional<boolean>>;
  /** Identify opaque renderer values without importing renderer implementation code. */
  readonly isAtomic?: Fn<[value: unknown], boolean>;
  /** Receive diagnostic data; absence avoids warning scans entirely. */
  readonly collect?: Fn<[diagnostic: BlueprintDiagnostic]>;
  /** Cache owned by the caller; object roots only. */
  readonly cache?: WeakMap<object, BlueprintCacheEntry[]>;
}
