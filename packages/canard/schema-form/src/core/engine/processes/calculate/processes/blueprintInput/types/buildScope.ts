import type {
  Blueprint,
  BlueprintChildEntry,
  BlueprintExpression,
  BlueprintNode,
  PropertyDeclaration,
} from '../../../../../structures/blueprint';
import type {
  EdgeInput,
  ExpressionInput,
  LayoutInput,
} from '../../../structures/contract/types/formInput';

/** State of one `describeBlueprint` call: the blueprint and the caches that keep its input graph finite. */
export interface BuildScope {
  /** The described blueprint. */
  readonly blueprint: Blueprint;
  /** Compiled expressions by authored address. */
  readonly expressionsByPath: ReadonlyMap<string, BlueprintExpression>;
  /** One expression input per compiled expression. */
  readonly expressionInputs: Map<BlueprintExpression, ExpressionInput>;
  /**
   * One layout per parent declaration list: a recursive reference reaches a declaration list whose children are
   * already described and gets that layout, so the graph stays finite and each edge is one per pair (child entry or
   * item template, the parent's own declaration list).
   */
  readonly layouts: WeakMap<readonly PropertyDeclaration[], LayoutInput>;
}

/** What binds one child under its parent: its template, its own declarations and how it joins the parent. */
export interface ChildBinding {
  /** Name or position of the child. */
  readonly name: string | number;
  /** How the child joins its parent. */
  readonly kind: EdgeInput['kind'];
  /** The child's template. */
  readonly node: BlueprintNode;
  /** The referring edge, absent for the root and for array positions. */
  readonly entry?: BlueprintChildEntry;
  /** The array template of an item or prefix position, whose `getItemEntries` builds the entry per position. */
  readonly host?: BlueprintNode;
  /** The child's own declarations: the entry's when present, else the template's. */
  readonly own: readonly PropertyDeclaration[];
}

/** The parent facts a child's contributions depend on. */
export interface ParentBinding {
  /** The parent's template; its virtual group entries declare member contributions. */
  readonly node: BlueprintNode;
  /** The parent's own declarations; their controls address the child. */
  readonly own: readonly PropertyDeclaration[];
  /** The parent's virtual groups by member name, indexed once per parent declaration list. */
  readonly members: ReadonlyMap<string, readonly GroupMembership[]>;
}

/** One virtual group a member belongs to, with what the group's sources supply to every member. */
export interface GroupMembership {
  /** The group's child entry under the parent. */
  readonly entry: BlueprintChildEntry;
  /** The member's first position in the group's fields. */
  readonly index: number;
  /** The parent's controls addressed to the group, read once per group. */
  readonly addressed: readonly PropertyDeclaration[];
}
