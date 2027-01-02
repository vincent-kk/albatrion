import type { Optional } from '@aileron/declare';

import type { NodeStrategy } from '../../../foundations/types/strategy';
import type { BlueprintNode, BlueprintNodeKind } from '../../blueprint';
import type { Behavior } from '../types/behavior';
import { finishNoInput } from './utils/slots/finishNoInput';
import { finishStringInput } from './utils/slots/finishStringInput';

/** Rows of every kind by the strategy they serve; a missing cell is a combination no field can have. */
type BehaviorTable = Readonly<{
  [type in BlueprintNodeKind]?: Readonly<{
    branch?: Behavior;
    terminal?: Behavior;
  }>;
}>;

/**
 * Build one immutable row of the table.
 * @param type - Dispatch kind of the row
 * @param strategy - Fixed shape of the row
 * @param finishInput - Input completion; only rows that can hold a string complete one
 * @returns The row every record of this kind and strategy shares
 */
const createRow = (
  type: BlueprintNodeKind,
  strategy: NodeStrategy,
  finishInput: Behavior['finishInput'] = finishNoInput,
): Behavior => Object.freeze({ finishInput, type, strategy });

/** Immutable kind and strategy dispatch table. */
export const BEHAVIORS = Object.freeze({
  string: Object.freeze({
    terminal: createRow('string', 'terminal', finishStringInput),
  }),
  number: Object.freeze({ terminal: createRow('number', 'terminal') }),
  boolean: Object.freeze({ terminal: createRow('boolean', 'terminal') }),
  null: Object.freeze({ terminal: createRow('null', 'terminal') }),
  union: Object.freeze({
    branch: createRow('union', 'branch', finishStringInput),
    terminal: createRow('union', 'terminal', finishStringInput),
  }),
  virtual: Object.freeze({ branch: createRow('virtual', 'branch') }),
  object: Object.freeze({
    branch: createRow('object', 'branch'),
    terminal: createRow('object', 'terminal'),
  }),
  array: Object.freeze({
    branch: createRow('array', 'branch'),
    terminal: createRow('array', 'terminal'),
  }),
}) satisfies BehaviorTable;

/** The same table read by a kind known only at run time. */
const rows: BehaviorTable = BEHAVIORS;

/**
 * Select the row for an occurrence's current template.
 * @param template - Blueprint template supplying the node kind
 * @param strategy - Active or initially supported strategy
 * @returns The kind and strategy row, if the combination is supported
 */
export const selectBehavior = (
  template: BlueprintNode,
  strategy: NodeStrategy,
): Optional<Behavior> => rows[template.kind]?.[strategy];
