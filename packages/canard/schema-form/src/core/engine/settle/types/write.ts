import type { FieldNodeWriteKind, WriteOption } from '../../types/value';
import type { FieldPath, InstanceId, RuleInstance } from './address';
import type { ModelValue } from './modelData';

/** Address in the working store, or a held live lifetime to resolve at application time. */
export type WriteTarget =
  | { readonly path: FieldPath }
  | { readonly instance: InstanceId };

/** An input handled by the operation's single value-application path. */
export type Write = Readonly<{ target: WriteTarget }> &
  (
    | {
        /** Caller input before source normalization, including undefined to clear. */
        readonly value: unknown;
        /** Whole replacement, named-key merge or initialization fill. */
        readonly mode: 'replace' | 'merge' | 'fill';
        /** Original entry kind and flags, retained for delivery and suppression. */
        readonly origin: {
          readonly kind: 'caller';
          readonly source: Exclude<
            FieldNodeWriteKind,
            FieldNodeWriteKind.Automatic
          >;
          readonly option: WriteOption;
        };
      }
    | {
        /** A selected, defined default that fills a field's empty place. */
        readonly value: Exclude<ModelValue, undefined>;
        /** Defaults preserve protected portions and held descendant keys. */
        readonly mode: 'fill';
        /** The mark and the charge belong to this same field and declaration. */
        readonly origin: {
          readonly kind: 'default';
          readonly rule: RuleInstance;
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
          readonly kind: 'inject';
          readonly rule: RuleInstance;
          readonly returnIndex: number;
        };
      }
  );
