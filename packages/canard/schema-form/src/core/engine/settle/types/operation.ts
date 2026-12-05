import type { FormWarningCode, SchemaFormError } from '@/schema-form/errors';

import type { ArrayOperation } from '../../record';
import type { WriteOption } from '../../types/value';
import type { FieldPath, InstanceId, RuleInstance } from './address';
import type { FormContext, ModelValue } from './modelData';
import type { BudgetFailure, DeclarationEvaluation } from './settlementFailure';
import type { PublishedReadings } from './solvedState';
import type { FieldSource } from './sourceState';
import type { Write, WriteTarget } from './write';

/** Caller write with its resolved mode and original delivery options. */
type CallerWrite = Extract<
  Write,
  { readonly origin: { readonly kind: 'caller' } }
>;

/** One operation or batch member, with a raw load allowed only at the entry that copies it. */
export type SettlementInput<LoadValue = ModelValue> =
  | {
      /** Install a caller value, resolving held targets against their current lifetimes. */
      readonly kind: 'write';
      /** Mode, target, raw input and originating call. */
      readonly write: CallerWrite;
    }
  | {
      /** Evaluate a caller updater once against the presently readable local value. */
      readonly kind: 'update';
      /** Address or live instance whose current value is supplied to the updater. */
      readonly target: WriteTarget;
      /**
       * Compute the raw write at entry.
       * @param value - Currently readable value at the resolved target
       * @returns Caller input to install using the selected write option
       */
      readonly update: (value: ModelValue) => unknown;
      /** Merge and automatic-write options of this member. */
      readonly option: WriteOption;
    }
  | {
      /** Edit array membership or a position under the array's declared policy. */
      readonly kind: 'array';
      /** Address or live identity of the affected array. */
      readonly target: WriteTarget;
      /** Requested array verb, with a valid index when the verb takes one. */
      readonly operation: Readonly<ArrayOperation>;
      /** Automatic-write option of this member. */
      readonly option: WriteOption;
    }
  | {
      /** Replace the context and settle its dependent declarations. */
      readonly kind: 'context';
      /** Acyclic context with pure function leaves. */
      readonly context: FormContext;
      /** Automatic-write option of this member. */
      readonly option: WriteOption;
    }
  | {
      /** Initialize the full form from supplied raw data. */
      readonly kind: 'load';
      /** Select first mount or public form reset. */
      readonly scope: 'mount' | 'formReset';
      /** Whole-form input, copied at the caller boundary before starting the operation. */
      readonly value: LoadValue;
      /** Context supplied for this load, if it changes at the same boundary. */
      readonly context?: FormContext;
      /** Automatic-write option of this member. */
      readonly option: WriteOption;
    }
  | {
      /** Reload one subtree or the members of a virtual target from their originals. */
      readonly kind: 'reset';
      /** Address or live lifetime, including a virtual group or the root. */
      readonly target: WriteTarget;
      /** Automatic-write option of this member. */
      readonly option: WriteOption;
    };

/** A surviving declaration failure or the budget error at one ordered boundary. */
type SettlementReport =
  | {
      /** A caller or reaction supplied recursive data beyond the implementation limit. */
      readonly kind: 'recursiveShape';
      /** Reported structural failure, separate from the reaction budget. */
      readonly error: SchemaFormError;
    }
  | {
      /** A charged handler tried to invoke a public write. */
      readonly kind: 'handlerWriteRefused';
      /** Authored handler occurrence that attempted the public write. */
      readonly rule: RuleInstance;
      /** First refused write's canonical data address. */
      readonly path: string;
    }
  | {
      /** An operation input contained cyclic data. */
      readonly kind: 'valueRefused';
      /** Destination of the refused input. */
      readonly path: string;
    }
  | {
      /** A departure resolver tried to invoke a public write. */
      readonly kind: 'resolverWriteRefused';
      /** First refused write's canonical address. */
      readonly path: string;
    }
  | {
      /** Latest failed evaluation of an occurrence with no later success in this operation. */
      readonly kind: 'declaration';
      /** Failed occurrence including its scoped error. */
      readonly evaluation: DeclarationEvaluation & {
        readonly error: SchemaFormError;
      };
    }
  | {
      /** Budget exhaustion that selected a rollback checkpoint. */
      readonly kind: 'budget';
      /** Declaration, participants or array expansion that exhausted the budget. */
      readonly failure: BudgetFailure;
      /** Phase in which the attempt was refused. */
      readonly phase: 'solve' | 'default' | 'inject' | 'materialize';
      /** Participant names at detection, including occurrences rolled back later. */
      readonly participants: readonly {
        /** Canonical data pointer when available from the failed step. */
        readonly path: string | undefined;
        /** Authored occurrence distinguished from other rules at the same pointer. */
        readonly schemaPath: string;
        /** First charging lifetime for an exhausted per-origin volume. */
        readonly origin?: string;
      }[];
    };

/** Reaction that wrote an address: a selected default (`default`) or an `injectTo` handler (`inject`). */
export type AutomaticWriteKind = 'default' | 'inject';

/** One operation's result consumed by the edge, before any delivery or feedback. */
export type SettlementOutcome =
  | {
      /** The operation installed a commit or published its failure diagnostic. */
      readonly kind: 'settled';
      /** Source and memory checkpoint used for this publication. */
      readonly checkpoint: 'final' | 'firstSolved' | 'callerOnly';
      /** Endpoint compared by the edge, including diagnostic readings on first-Solve failure. */
      readonly published: PublishedReadings;
      /** Surviving failures in report order, with the terminating budget error when present. */
      readonly reports: readonly SettlementReport[];
      /** Cleared live identities for comparison after the enclosing batch. */
      readonly clearedInteractions: readonly InstanceId[];
      /** Array verb's synchronous return, when this entry has one. */
      readonly arrayResult?: unknown;
      /** Effects of this member, absent when the input was skipped without a write scope or emission. */
      readonly memberEffects?: {
        /** Applied source addresses belonging to the selected checkpoint. */
        readonly writtenPaths: ReadonlySet<string>;
        /** Address scopes this member wrote; true includes all descendants. */
        readonly addressedWrites?: ReadonlyMap<string, boolean>;
        /** Applied reaction scopes supplied by a field other than the direct emitter. */
        readonly foreignReactionWrites?: ReadonlyMap<string, boolean>;
        /** Previous bindings for source slots whose raw data this member could change. */
        readonly previousSources?: ReadonlyMap<string, FieldSource | undefined>;
        /** Input source captured after the caller write and before the first Solve. */
        readonly emission?: {
          /** Installed source, including retained merge members and explicit absence. */
          readonly value: ModelValue;
        };
      };
      /**
       * Pointers that a default or an `injectTo` handler wrote in the committed final solution, the caller's own
       * address included when a reaction rewrote it, each with the kind of the reaction that wrote it last, in the
       * order of their last writes; absent when no reaction write survives the checkpoint. Working memory of this
       * operation.
       */
      readonly automaticWrites?: ReadonlyMap<string, AutomaticWriteKind>;
    }
  | {
      /** The held lifetime is retired, so the operation leaves the current endpoint unchanged. */
      readonly kind: 'refused';
      /** Retired identity from the held reference in this mount. */
      readonly instance: InstanceId;
      /** Last address of the retired lifetime for the warning. */
      readonly path: FieldPath;
      /** Warning mapped to the public transport by the edge. */
      readonly code: typeof FormWarningCode.DetachedNodeWrite;
    };
