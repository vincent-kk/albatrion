import type { FieldNodeInputLifetime } from '../../../record';
import type { InstanceId } from '../../types/address';
import type { FieldReading } from '../../types/solvedState';
import type { FieldSource } from '../../types/sourceState';

/** The location and layout needed to look up a field's installed source. */
export type InputSourceBinding = Pick<
  FieldReading,
  'path' | 'template' | 'slot' | 'parent'
>;

/** Only the facts of a completed member needed at the screen decision. */
export interface InputScreenMember {
  /** Explicit address scopes, including no-op writes. */
  readonly addressedWrites?: ReadonlyMap<string, boolean>;
  /** Direct input emitter, when the operation came from a mounted input. */
  readonly emitter?: { instance: InstanceId; lifetime: FieldNodeInputLifetime };
  /** Applied reaction scopes whose rule belongs to another field. */
  readonly foreignReactionWrites?: ReadonlyMap<string, boolean>;
  /** Previous raw binding of every source slot the member changed. */
  readonly previousSources?: ReadonlyMap<string, FieldSource | undefined>;
  /** Previous location and layout, present only for changed field bindings. */
  readonly previousFields: Map<InstanceId, InputSourceBinding | undefined>;
  /** Fields whose published value changed during the member. */
  readonly changedValues: Set<InstanceId>;
}
