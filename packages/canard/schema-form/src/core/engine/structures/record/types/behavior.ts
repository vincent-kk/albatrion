import type { Fn, Nullable, Optional } from '@aileron/declare';

import type {
  BlueprintChildEntry,
  BlueprintNode,
  BlueprintNodeKind,
} from '../../blueprint';
import type { NodeStrategy } from '../../../foundations/types/strategy';
import type { FieldNodeRecord } from './record';
import type { FieldNodeRuntime } from './runtime';

/** Caller verb represented without changing a node or its children. */
export type ArrayOperation<Value = unknown> =
  | { kind: 'push'; value: Value }
  | { kind: 'pop' }
  | { kind: 'update'; index: number; value: Value }
  | { kind: 'remove'; index: number }
  | { kind: 'insert'; index: number; value: Value }
  | { kind: 'clear' };

/** Kind, strategy and input-completion policy of one field row. */
export interface Behavior<Self = unknown> {
  /** Return a completed input string, or undefined when there is no write. */
  finishInput<Node extends Self>(node: FieldNodeRecord<Node>): Optional<string>;
  /** Stable dispatch kind of this row. */
  readonly type: BlueprintNodeKind;
  /** Fixed branch or terminal shape of this row. */
  readonly strategy: NodeStrategy;
}

/** Per-tree creation callback supplied by the composition root. */
export type FieldNodeFactory<Self> = Fn<
  [
    entry: BlueprintChildEntry | BlueprintNode,
    parent: Nullable<Self>,
    runtime: FieldNodeRuntime<Self>,
    template: BlueprintNode,
    strategy: NodeStrategy,
  ],
  Self
>;
