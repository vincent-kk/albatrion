import type { Expression, Schema, Template } from '../types';

/** One condition with the depth of the occurrence that supplies its view. */
export interface ScopedCondition {
  /** Kind reported by the schema front end. */
  kind: 'active' | 'if' | 'discriminator';
  /** Authored guard location. */
  schemaPath: string;
  /** Data-host depth where the expression's authored pointers start. */
  depth: number;
  /** Pure predicate on its registered reads. */
  expression: Expression;
  /** Whether the condition selects the complementary branch. */
  isNegated?: boolean;
  /** Conditions that must hold before this condition can admit its declaration. */
  appliesWhen?: readonly ScopedCondition[];
  /** Sibling field whose emitted tag selects this alternative. */
  discriminatorName?: string;
}

/** A schema contribution before its facets are assembled for Solve. */
export interface SchemaDeclaration {
  /** Source record of this contribution. */
  schema: Schema;
  /** Authored location, with JSON Pointer escaping. */
  schemaPath: string;
  /** Keyword/index vector shared by controls at this authored position. */
  rank: number[];
  /** Conditions on this declaration, including ancestors. */
  conditions: readonly ScopedCondition[];
  /** Non-field controls supplied by a group that addresses this child. */
  controlGroup?: boolean;
  /** Fragment constraints belong to the host, while its controls address children. */
  fragment?: boolean;
  /** Contribution reached through a reference at the same field position. */
  reference?: boolean;
  /** Shape hint from a disjunction without an explicit selector. */
  declarationOnly?: boolean;
  /** Name of the sibling whose active condition selects these member controls. */
  virtualGroupGate?: string;
  /**
   * The member's position in a virtual group that declares these controls. The group's
   * `derived` yields a tuple of this length and supplies element `index`; the group sits
   * beside the member, so its reads need no rebasing.
   */
  element?: { index: number; length: number };
}

/** A reference template with the authored declarations available for inspection. */
export interface CompiledTemplate extends Template {
  /** Declarations for this slot, including conditional, inactive contributions. */
  declarations: SchemaDeclaration[];
  /** Whether a structural path returns to a template on the current chain. */
  isRecursive?: true;
  /** At least one reachable item position has distinct structural candidates. */
  hasItemFolds?: true;
  /** At least one reachable field has explicit terminal storage. */
  hasTerminals?: true;
  /** Distinct kind folds available at an item without a static shape owner. */
  itemFolds?: readonly string[];
  /** Statically named compiled children. */
  properties: Map<string, CompiledTemplate>;
  /** Compiled tuple positions. */
  prefixItems?: CompiledTemplate[];
  /** Compiled wildcard item schema. */
  items?: CompiledTemplate;
}
