import type { BlueprintExpression, BlueprintOptions } from '../../blueprint';
import type { FieldNodeRecord } from '../../record';
import type { DeclarationKey, InstanceId } from './address';
import type { ExitResolver } from './commit';
import type { FieldMemory } from './fieldMemory';
import type { ModelData, ModelValue } from './modelData';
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
    readonly disableAutomaticWrites: boolean;
    readonly unsetOnInactive: boolean;
  };
  /** Pure interpretation and schema analysis providers, compared by supplied identity. */
  readonly providers: {
    readonly predicate?: (condition: ModelData, value: ModelValue) => boolean;
    readonly isAtomic?: BlueprintOptions['isAtomic'];
    readonly isTerminal?: BlueprintOptions['isTerminal'];
  };
  /** Exit resolver registrations, preserving per-lifetime order. */
  readonly resolvers: readonly ExitResolver[];
  /** Current acyclic context data. Pure callable leaves retain identity. */
  readonly context: Readonly<Record<string, ModelData>>;
  /** Aligned initialization data, preserving absent entries and installed extent. */
  readonly loadSnapshot: ModelValue;
  /** All installed and retained slots in canonical binding order. */
  readonly sources: readonly FieldSource[];
  /** Next free identity within this mount. */
  readonly nextInstance: InstanceId;
  /** Instance-owned memory in identity order, with no keys or marks for inactive lifetimes. */
  readonly memory: readonly {
    readonly instance: InstanceId;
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
 * @remarks The engine test "equal form states behave equally" compares future inputs and observations.
 */
export type ReadFormState = <Self extends FieldNodeRecord<Self>>(
  root: Self,
) => FormState;
