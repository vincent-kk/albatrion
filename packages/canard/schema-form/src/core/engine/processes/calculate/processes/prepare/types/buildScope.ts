import type {
  Blueprint,
  BlueprintChildEntry,
  BlueprintExpression,
  BlueprintNode,
  GateWays,
  PropertyDeclaration,
} from '../../../../../structures/blueprint';
import type { GroupMembership } from '../../../../compile';
import type {
  EdgeInput,
  ExpressionInput,
  GateInput,
  LayoutInput,
  ReadInput,
} from '../../../structures/contract/types/graphInput';

/** State of one `buildGraphInput` call: the blueprint and the caches that keep its input graph finite. */
export interface BuildScope {
  /** The blueprint the input is built from. */
  readonly blueprint: Blueprint;
  /** Compiled expressions by authored address. */
  readonly expressionsByPath: ReadonlyMap<string, BlueprintExpression>;
  /** One expression input per compiled expression. */
  readonly expressionInputs: Map<BlueprintExpression, ExpressionInput>;
  /** One list of reads per authored `watch`, so every template that declares it has the same one. */
  readonly watchLists: WeakMap<readonly unknown[], readonly ReadInput[]>;
  /** The bound lists of each joined condition, by the condition they are asked behind; none where they tell that themselves. */
  readonly wayLists: WeakMap<
    GateWays,
    Map<GateInput | undefined, readonly (readonly GateInput[])[]>
  >;
  /**
   * One layout per parent declaration list: a recursive reference reaches a declaration list whose children are
   * already built and gets that layout, so the graph stays finite and each edge is one per pair (child entry or
   * item template at one position, the parent's own declaration list).
   */
  readonly layouts: WeakMap<readonly PropertyDeclaration[], LayoutInput>;
}

/** What binds one child under its parent: its template, its own declarations and how it joins the parent. */
export interface ChildBinding {
  /** Name or position of the child. */
  readonly name: string | number;
  /** The prefix index or first rest index when binding an array position. */
  readonly firstIndex?: number;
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
