import type { Optional } from '@aileron/declare';

import type { BlueprintNode, BlueprintNodeKind } from '../../blueprint';
import type { Behavior } from '../types/behavior';
import type { NodeStrategy } from '../../../foundations/types/strategy';
import { arrayBehavior } from './arrayBehavior';
import { booleanBehavior } from './booleanBehavior';
import { nullBehavior } from './nullBehavior';
import { numberBehavior } from './numberBehavior';
import { objectBehavior } from './objectBehavior';
import { stringBehavior } from './stringBehavior';
import {
  unionBehavior,
  unionBranchBehavior,
} from './unionBehavior';
import { virtualBehavior } from './virtualBehavior';

/** Immutable kind and strategy dispatch table. */
export const BEHAVIORS: Readonly<{
  [type in BlueprintNodeKind]?: Readonly<{
    branch?: Behavior;
    terminal?: Behavior;
  }>;
}> = Object.freeze({
  string: Object.freeze({ terminal: stringBehavior }),
  number: Object.freeze({ terminal: numberBehavior }),
  boolean: Object.freeze({ terminal: booleanBehavior }),
  null: Object.freeze({ terminal: nullBehavior }),
  union: Object.freeze({
    branch: unionBranchBehavior,
    terminal: unionBehavior,
  }),
  virtual: Object.freeze({ branch: virtualBehavior }),
  object: objectBehavior,
  array: arrayBehavior,
});

/**
 * Select the row for an occurrence's current template.
 * @param template - Blueprint template supplying the node kind
 * @param strategy - Active or initially supported strategy
 * @returns The kind and strategy row, if the combination is supported
 */
export const selectBehavior = (
  template: BlueprintNode,
  strategy: NodeStrategy,
): Optional<Behavior> => BEHAVIORS[template.kind]?.[strategy];
