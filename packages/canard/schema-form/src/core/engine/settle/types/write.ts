import type { FieldNodeWriteKind, WriteOption } from '../../types/value';
import type { FieldPath, InstanceId, RuleInstance } from './address';
import type { ModelValue } from './modelData';

/** Address in the working store, or a held live lifetime to resolve at application time. */
export type WriteTarget =
  | {
      /** Absolute token path in the working tree. */
      readonly path: FieldPath;
    }
  | {
      /** Held identity to resolve against the mount's live instances. */
      readonly instance: InstanceId;
    }
  | {
      /**
       * Absolute decoded names in data order. Application decides whether each
       * name is an object key or an array position using the working container.
       */
      readonly segments: readonly string[];
    };

/** An input handled by the operation's single value-application path. */
export type Write = {
  /** The destination resolved anew when the operation applies this write. */
  readonly target: WriteTarget;
} & (
  | {
      /** Copied caller input before source normalization, including undefined to clear. */
      readonly value: ModelValue;
      /** Whole replacement, named-key merge or initialization fill. */
      readonly mode: 'replace' | 'merge' | 'fill';
      /** Original entry kind and flags, retained for delivery and suppression. */
      readonly origin: {
        /** Input supplied by a public entry. */
        readonly kind: 'caller';
        /** Entry origin for delivery and diagnostics. */
        readonly source: Exclude<
          FieldNodeWriteKind,
          FieldNodeWriteKind.Automatic
        >;
        /** Flags supplied to this public call. */
        readonly option: WriteOption;
      };
    }
  | {
      /** The writer's own copy of the selected, defined default for a field's empty place. */
      readonly value: Exclude<ModelValue, undefined>;
      /** Defaults preserve protected portions and held descendant keys. */
      readonly mode: 'fill';
      /** The mark and the charge belong to this same field and declaration. */
      readonly origin: {
        /** Fill selected by the default reaction. */
        readonly kind: 'default';
        /** Authored supplier and lifetime whose lineage is charged. */
        readonly rule: RuleInstance;
        /** Raw initial portions supplied by this default, before merging. */
        readonly initial?: ModelValue;
        /** First refused address of the admitted default proposal. */
        readonly recursiveInputRefusal?: FieldPath;
        /** Store slot whose working default mark the operation consumes. */
        readonly slot: string;
      };
    }
  | {
      /** A defined entry from a handler return, detached from its argument data. */
      readonly value: Exclude<ModelValue, undefined>;
      /** Load protection can turn this whole value into a recursive fill. */
      readonly mode: 'replace';
      /** Firing identity and index in the authored handler's returned list. */
      readonly origin: {
        /** Defined entry returned by a firing handler. */
        readonly kind: 'inject';
        /** Authored handler and source lifetime counted once for the firing. */
        readonly rule: RuleInstance;
        /** Zero-based list index of this entry, retaining the authored merge order. */
        readonly returnIndex: number;
        /** Raw handler address retained for a schema-level refusal report. */
        readonly address?: string;
      };
    }
);
