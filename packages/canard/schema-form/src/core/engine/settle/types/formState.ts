import type { BlueprintExpression, BlueprintOptions } from '../../blueprint';
import type { FieldNodeRecord } from '../../record';
import type { DeclarationKey, FieldPath, InstanceId } from './address';
import type { ExitResolver } from './commit';
import type { FieldMemory } from './fieldMemory';
import type { FormContext, ModelData, ModelValue } from './modelData';
import type { SolveInput } from './solve';
import type {
  DepartureSettings,
  FieldReading,
  PublishedReadings,
  SolvedBaseline,
} from './solvedState';
import type { FieldSource } from './sourceState';

/** Replay reading that represents a compiled departure expression by its authored inputs. */
type FormStateReading = Omit<FieldReading, 'departure'> & {
  /** Selected departure settings with compiler-created function identities erased. */
  readonly departure: Omit<DepartureSettings, 'unsetOnInactive'> & {
    /** Authored expression address and read paths, or a literal unset option. */
    readonly unsetOnInactive?:
      | boolean
      | Pick<BlueprintExpression, 'schemaPath' | 'dependencies'>;
  };
};

/**
 * Materialized public readings for whole-state comparison.
 * @typeParam Reading - Role reading whose lifetime map is serialized in identity order
 */
type FormStateReadings<Reading extends PublishedReadings> = Omit<
  Reading,
  'fields'
> & {
  /** Frozen rows ordered by mount-local lifetime identity. */
  readonly fields: readonly FormStateReading[];
};

/** All model state at a public boundary, detached from runtime containers and live records. */
export interface FormState {
  /** Authored schema before analysis, including ordered declarations and pure functions. */
  readonly schema: ModelData;
  /** Authored enumeration order, preserved when comparing schema objects as data. */
  readonly declarationOrder: readonly DeclarationKey[];
  /** Effective semantic options, with defaults materialized even when the caller omitted them. */
  readonly options: {
    /** Effective form default for whether declarations can write. */
    readonly disableAutomaticWrites: boolean;
    /** Effective form default for clearing a departing source. */
    readonly unsetOnInactive: boolean;
  };
  /** Pure interpretation and schema analysis providers, compared by supplied identity. */
  readonly providers: {
    /** Supplied schema condition evaluator, absent when neither branch is admitted. */
    readonly predicate?: SolveInput['predicate'];
    /** Supplied classifier for opaque value types, when configured. */
    readonly isAtomic?: BlueprintOptions['isAtomic'];
    /** Supplied classifier for terminal fields, when configured. */
    readonly isTerminal?: BlueprintOptions['isTerminal'];
  };
  /** Exit resolver registrations, preserving per-lifetime order. */
  readonly resolvers: readonly ExitResolver[];
  /** Current acyclic context data. Pure callable leaves retain identity. */
  readonly context: FormContext;
  /** Aligned initialization data, preserving absent entries and installed extent. */
  readonly loadSnapshot: ModelValue;
  /** Address of an inactive supplied shape whose activation will exceed the depth limit. */
  readonly recursiveInputRefusal?: FieldPath;
  /** All installed and retained slots in canonical binding order. */
  readonly sources: readonly FieldSource[];
  /** Next free identity within this mount. */
  readonly nextInstance: InstanceId;
  /** Last addresses of retired lifetimes that can still receive a held call. */
  readonly retired: readonly {
    /** Retired lifetime in this mount. */
    readonly instance: InstanceId;
    /** Last known address carried by a refused held write. */
    readonly path: FieldPath;
  }[];
  /** Instance-owned memory in identity order, with no keys or marks for inactive lifetimes. */
  readonly memory: readonly {
    /** Lifetime owning the committed memory in this mount. */
    readonly instance: InstanceId;
    /** Persistent comparison keys and interaction state for that lifetime. */
    readonly value: FieldMemory;
  }[];
  /** Last successful baseline. It stays fixed when a first Solve fails. */
  readonly baseline: FormStateReadings<SolvedBaseline>;
  /** Diagnostic public readings only at a failed-first-solve boundary. */
  readonly diagnostic?: FormStateReadings<PublishedReadings>;
}

/**
 * Snapshot the complete semantic state at a public boundary.
 * @param root - Mounted root record after a commit or diagnostic publication
 * @returns Plain, acyclic data with the model's supplied pure functions treated as leaves
 * @remarks "Equal form states behave equally" applies the same input sequence
 * to independent mounts with equal snapshots and compares the next states,
 * published endpoints, ordered failures and cleared interactions.
 */
export type ReadFormState = <Self extends FieldNodeRecord<Self>>(
  root: Self,
) => FormState;
