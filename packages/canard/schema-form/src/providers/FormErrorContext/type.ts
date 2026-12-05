import type { Fn } from '@aileron/declare';

import type { FieldNode } from '@/schema-form/core';
import type {
  FormErrorOrigin,
  FormErrorRecord,
  FormErrorReporter,
} from '@/schema-form/errors';

/** Mutable instance service retained outside the root boundary. */
export interface FormErrorService extends FormErrorReporter {
  /** Latest committed consumer of form records. */
  onError?: Fn<[record: FormErrorRecord]>;
  /** Current load root retained for buffered and boundary observer scopes. */
  root?: FieldNode;
  /** Number of started loads; field read detectors compare it to report a first read once per load. */
  loadEpoch: number;
  /** Private identity for warning deduplication within one original form-level load. */
  warningScope: object;
  /** Report a moved record in its original warning lifetime. */
  reportInLoad(record: FormErrorRecord, scope: object): void;
  /** Subscribe a development detector to the next load boundary. */
  subscribeLoad?: (listener: Fn) => Fn;
  /** Start a load's warning lifetime and advance `loadEpoch` without dropping error identities. */
  beginLoad(): void;
  /** Drain speculative load errors if the root boundary abandons its children. */
  drainPendingLoad?: Fn;
  /** Report a caught error without rethrowing it. */
  capture(
    error: unknown,
    origin: FormErrorOrigin,
    componentStack?: string,
    path?: string,
  ): void;
}
