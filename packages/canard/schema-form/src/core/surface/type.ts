import type {
  Dictionary,
  Fn,
  Nullable as NullableValue,
  Nullish,
  Optional,
} from '@aileron/declare';

import type { LiteralPrimitiveKind } from '@/schema-form/types';

import type { BlueprintSchema, NodeStrategy, SchemaTypeName } from '../engine';
import type { FieldNodeListener } from '../engine';
import type { FieldNodeRuntime } from '../engine';
import type { FieldNodeEventType, FieldNodeRequestType } from '../engine';
import type { NodeStateFlags } from '../engine';
import { WriteOption } from '../engine';
import type { ValidationIssue } from '../engine';

/** How a value write treats the keys it omits: `Overwrite` drops them, `Merge` keeps them. */
export const SetValueOption: Readonly<
  Pick<typeof WriteOption, 'Overwrite' | 'Merge'>
> = Object.freeze({
  Overwrite: WriteOption.Overwrite,
  Merge: WriteOption.Merge,
});
export type SetValueOption =
  (typeof SetValueOption)[keyof typeof SetValueOption];

export type UnionMemberType = Exclude<SchemaTypeName, 'null'>;
export type UnionSchemaType = readonly [
  UnionMemberType,
  UnionMemberType,
  ...UnionMemberType[],
];
export type NodeDiagnostics = FieldNodeRuntime<unknown>['diagnostics'];
export type InactiveValue = Readonly<{ path: string; value: unknown }>;

/** Value admitted by one static JSON kind, before schema validation. */
export type ValueForKind<Kind extends UnionMemberType> = Kind extends 'string'
  ? string
  : Kind extends 'number' | 'integer'
    ? number
    : Kind extends 'boolean'
      ? boolean
      : Kind extends 'object'
        ? Dictionary<unknown>
        : Kind extends 'array'
          ? readonly unknown[]
          : never;

/** Surface every node kind shares; record storage remains behind the runtime class. */
export interface NodeSurface<
  Kind extends string,
  Strategy extends NodeStrategy,
  SchemaType,
  Value,
  Children,
  Nullable extends boolean = boolean,
> {
  readonly type: Kind;
  readonly strategy: Strategy;
  readonly schemaType: SchemaType;
  /**
   * What the field shows: its settings merged from the declarations that apply, with the `jsonSchema` of each child that is
   * there under `properties` and at the places of a tuple. A child that a condition closed has no entry. `items` holds what every
   * new row will show; read a row that exists from the row. It is another object after a change of a child, of which this node
   * sends no event: subscribe to the child to follow its settings.
   */
  readonly jsonSchema: BlueprintSchema;
  /** Whether the effective declaration requires this occurrence. */
  readonly isRequired: boolean;
  /**
   * Whether the field takes null now. It is false while a type that applies excludes null, one under a condition included, and
   * true again when that type no longer applies; a change sends `UpdateControlledProperties`. The type parameter says what the
   * declaration allows, so the literal `true` does not promise it for the present.
   */
  readonly isNullable: Nullable;
  readonly depth: number;
  readonly isRoot: boolean;
  readonly rootNode: FieldNode;
  readonly parentNode: NullableValue<FieldNode>;
  readonly name: string;
  readonly escapedName: string;
  readonly path: string;
  readonly children: Children;
  /** Kept raw source. An array includes installed positions, and an object branch has its own presence and opaque entries. An empty non-nullable item stores null. */
  readonly source: unknown;
  /** Undeclared object keys retained in incoming own-key order. */
  readonly extras: unknown;
  readonly value: Value;
  readonly outputValue: unknown;
  /** Retained values below this storage address, or below a virtual group's constituent addresses; detached reads retain the exit snapshot. */
  readonly inactiveValues: readonly InactiveValue[];
  /** Whether this occurrence remains in the current shape. */
  readonly isActive: boolean;
  /** Local visibility after active declarations are combined. */
  readonly isVisible: boolean;
  /** Whether this occurrence is active and visible, independent of disabled state. */
  readonly isPresent: boolean;
  /** Local read-only state including the standard schema readOnly flag. */
  readonly isReadOnly: boolean;
  /** Local input lock independent of presence. */
  readonly isDisabled: boolean;
  /** Effective watched values read from the emitted tree. */
  readonly watchValues: readonly unknown[];
  /** Shared context reference supplied by the current Form binding. */
  readonly context: Readonly<Dictionary<unknown>>;
  /** Whether the retained source value misses the effective accepted types. */
  readonly isMisfit: boolean;
  readonly misfits: readonly string[];
  readonly diagnostics: NodeDiagnostics;
  /** Original loaded input at this address, or the declaration-ordered tuple of a virtual group's constituent inputs; detached reads retain the exit snapshot. */
  readonly defaultValue: unknown;
  /** User-input state truthiness; React consumers re-read on UpdateState. */
  readonly isEdited: boolean;
  /** Blur state truthiness; React consumers re-read on UpdateState. */
  readonly isTouched: boolean;
  /**
   * Whether current form output differs from the last root load at this path or any constituent storage address of a virtual group.
   * False before the first load and after detach. Array positions matter; the order of an object's keys does not.
   * Re-read on the root node's UpdateValue, UpdateState or RequestRefresh and this node's UpdatePath; rebind when the root or node changes. Both root-load paths deliver RequestRefresh, including a same-output reset. Detached references do not gain new events.
   */
  readonly isDivergent: boolean;
  find(
    pointer?: NullableValue<string | readonly string[]>,
  ): NullableValue<FieldNode>;
  findNodes(
    pointer?: NullableValue<string | readonly string[]>,
  ): readonly FieldNode[];
  /**
   * Call `visitor` on this node and then its descendants in preorder, siblings in order.
   * From a live node only nodes in the current shape are visited; from a detached node, the
   * subtree it was detached with. Terminals are leaves, a node reached twice through a reference
   * is visited once, and nodes created during the walk may be missed. Returning `false` skips
   * that node's descendants. The walk batches like `batch`: every write applies at its call, so reads
   * later in the walk see it, and the deliveries wait until the walk ends, or until an enclosing
   * batch ends.
   */
  visitSubtree(visitor: Fn<[node: FieldNode], void | boolean>): void;
  setValue(value: unknown, option?: SetValueOption): void;
  resetSubtree(): void;
  /** Local interaction flags, patched through the dispatcher on assignment. */
  state: NodeStateFlags;
  /** Patch this occurrence's interaction flags. */
  setState(state: NodeStateFlags): void;
  /**
   * Interaction flags present on at least one node in the current tree shape.
   * Published values are `true` or absent; `false` is never emitted, and the
   * type admits `boolean | undefined` so consumers may keep a wider copy.
   */
  readonly globalState: Readonly<Dictionary<Optional<boolean>>>;
  /** Patch interaction flags throughout this live subtree. */
  setSubtreeState(state: NodeStateFlags): void;
  /** Clear interaction flags throughout this live subtree. */
  clearSubtreeState(): void;
  /** Displayed validator and external issues for this occurrence. */
  readonly errors: readonly ValidationIssue[];
  /** Issues below positions with no field defined by this branch. */
  readonly unboundErrors: readonly ValidationIssue[];
  /** Ordered whole-tree validator issues. */
  readonly globalErrors: readonly ValidationIssue[];
  /** Replace this occurrence's external issues; a non-root write also replaces the root list's issues at this path. */
  setExternalErrors(errors: readonly ValidationIssue[]): void;
  /** Clear this occurrence's external issues; a non-root clear also removes the root list's issues at this path. */
  clearExternalErrors(): void;
  /** Request a fresh whole-schema validation verdict. */
  validate(): Promise<readonly ValidationIssue[]>;
  /** Subscribe to future event deliveries. */
  subscribe(listener: FieldNodeListener): Fn;
  /** Read the accumulated delivery revision for selected event bits. */
  revision(mask?: FieldNodeEventType): number;
  /** Request one renderer action. */
  request(kind: FieldNodeRequestType): void;
  /**
   * Group synchronous writes in one outer delivery boundary: event deliveries, validation
   * requests and `onChange` wait until the outermost write or batch ends and are delivered there,
   * once for all writes; a value that is back where it was delivers nothing. The writes themselves
   * do not wait. Each value write, array method, form reset and `resetSubtree()` settles at its call
   * as it does outside a batch, with the defaults, formulas and handlers it sets off, so reads and
   * updaters inside the batch see the last completed call, an array method returns its usual result
   * and surviving item nodes keep their identity. A batch therefore merges deliveries but does not
   * reduce the cost of many writes; one `setValue` of the final value settles once.
   * @param fn - Synchronous writes to group; a nested `batch` joins the outer boundary
   * @throws Only as the outermost write: after the calls it completed are delivered,
   * the failure `fn` threw, or one `FormErrorCode.MultipleErrors` error when settlement, listener or
   * callback failures were also collected, which can throw even when `fn` returns. A batch nested in
   * another batch rethrows a failure of `fn` at once, before the deliveries; a batch started inside another
   * write's callbacks returns and leaves its failures to that write.
   */
  batch(fn: Fn): void;
}

export type StringNode = NodeSurface<
  'string',
  'terminal',
  'string',
  Optional<NullableValue<string>>,
  null
>;
export type NumberNode = NodeSurface<
  'number',
  'terminal',
  'number' | 'integer',
  Optional<NullableValue<number>>,
  null
>;
export type BooleanNode = NodeSurface<
  'boolean',
  'terminal',
  'boolean',
  Optional<NullableValue<boolean>>,
  null
>;
export type NullNode = NodeSurface<'null', 'terminal', 'null', Nullish, null>;
export type ObjectNode =
  | NodeSurface<
      'object',
      'branch',
      'object',
      Optional<NullableValue<Dictionary<unknown>>>,
      readonly FieldNode[]
    >
  | NodeSurface<
      'object',
      'terminal',
      'object',
      Optional<NullableValue<Dictionary<unknown>>>,
      null
    >;
/** Structural edits shared by branch and terminal array nodes. */
interface ArrayNodeMethods<Item> {
  /** Append one caller value and return the new length synchronously. */
  push(value?: Item): number;
  /** Remove the final position and return its last committed value. */
  pop(): Optional<Item>;
  /** Replace one position without changing its snapshot or identity. */
  update(index: number, value: Item): Optional<Item>;
  /** Remove one position and return its last committed value. */
  remove(index: number): Optional<Item>;
  /**
   * Insert one caller value at a position in [0, length] and return the new length synchronously.
   * Items at and after `index` keep their nodes and keys and move one position back; `index` equal
   * to the length appends exactly like `push`. A negative, fractional or larger index changes
   * nothing and returns the current length. A host holding a non-array value becomes `[value]` at
   * index 0, like `push`, and ignores any other index. `minItems` and `maxItems` are not enforced.
   * @param index - Integer position in [0, length]
   * @param value - Value of the new item; omitted or undefined lets the new item fill its defaults
   * @returns Array length after the call
   */
  insert(index: number, value?: Item): number;
  /** Remove every position without returning an item. */
  clear(): void;
}

export type ArrayNode<Item = unknown> =
  | (NodeSurface<
      'array',
      'branch',
      'array',
      Optional<NullableValue<readonly Item[]>>,
      readonly FieldNode[]
    > &
      ArrayNodeMethods<Item>)
  | (NodeSurface<
      'array',
      'terminal',
      'array',
      Optional<NullableValue<readonly Item[]>>,
      null
    > &
      ArrayNodeMethods<Item>);
export type VirtualNode = NodeSurface<
  'virtual',
  'branch',
  undefined,
  Optional<readonly unknown[]>,
  readonly FieldNode[]
>;

/** A multiple-kind node whose strategy determines whether it owns child fields. */
export type UnionNode<
  Types extends UnionSchemaType = UnionSchemaType,
  Nullable extends boolean = boolean,
> =
  | (NodeSurface<
      'union',
      'terminal',
      Types,
      UnionValue<Types, Nullable>,
      null,
      Nullable
    > & {
      /** The source value matches an accepted union member. */
      readonly isMisfit: false;
    })
  | (NodeSurface<'union', 'terminal', Types, unknown, null, Nullable> & {
      /** The retained source value lies outside the accepted union members. */
      readonly isMisfit: true;
    })
  | ('array' extends Types[number]
      ?
          | ArrayBranchUnionNode<Types, Nullable, false>
          | ArrayBranchUnionNode<Types, Nullable, true>
      : 'object' extends Types[number]
        ?
            | BranchUnionNode<Types, Nullable, false>
            | BranchUnionNode<Types, Nullable, true>
        : never);

/** A branch reads the matching value type only when the source fits. */
interface BranchUnionNode<
  Types extends UnionSchemaType,
  Nullable extends boolean,
  Misfit extends boolean,
> extends NodeSurface<
    'union',
    'branch',
    Types,
    Misfit extends true ? unknown : UnionValue<Types, Nullable>,
    readonly FieldNode[],
    Nullable
  > {
  /** Whether the retained source lies outside the accepted union members. */
  readonly isMisfit: Misfit;
}

/** A union branch with declared array positions supports ordinary array edits. */
interface ArrayBranchUnionNode<
  Types extends UnionSchemaType,
  Nullable extends boolean,
  Misfit extends boolean,
> extends BranchUnionNode<Types, Nullable, Misfit>,
    ArrayNodeMethods<unknown> {}

/** Value of a union whose source matches its allowed kinds. */
type UnionValue<
  Types extends UnionSchemaType,
  Nullable extends boolean,
> = Optional<
  ValueForKind<Types[number]> | (Nullable extends true ? null : never)
>;

/** Union input sees the misfit lamp without accepting a misfitting write. */
export type FieldNodeInputProps<
  Types extends UnionSchemaType = UnionSchemaType,
  Nullable extends boolean = boolean,
> =
  | {
      readonly misfit: false;
      readonly value: Optional<
        ValueForKind<Types[number]> | (Nullable extends true ? null : never)
      >;
      readonly onChange: Fn<
        [
          value: Optional<
            ValueForKind<Types[number]> | (Nullable extends true ? null : never)
          >,
        ]
      >;
    }
  | {
      readonly misfit: true;
      readonly value: unknown;
      readonly onChange: Fn<
        [
          value: Optional<
            ValueForKind<Types[number]> | (Nullable extends true ? null : never)
          >,
        ]
      >;
    };

/** Public type discrimination is independent of the single runtime class. */
export type FieldNode =
  | StringNode
  | NumberNode
  | BooleanNode
  | NullNode
  | ObjectNode
  | ArrayNode
  | VirtualNode
  | UnionNode;
export type BranchNode = Extract<FieldNode, { strategy: 'branch' }>;
export type TerminalNode = Exclude<FieldNode, BranchNode>;

/** Node inference recognizes concrete collection kinds as well as primitive literals. */
type LiteralKind<Value> = LiteralPrimitiveKind<
  Value,
  Value extends readonly unknown[]
    ? 'array'
    : Value extends Dictionary<unknown>
      ? 'object'
      : never
>;
type KindNode<Kind> = Kind extends 'string'
  ? StringNode
  : Kind extends 'number' | 'integer'
    ? NumberNode
    : Kind extends 'boolean'
      ? BooleanNode
      : Kind extends 'null'
        ? NullNode
        : Kind extends 'object'
          ? ObjectNode
          : Kind extends 'array'
            ? ArrayNode
            : Kind extends 'virtual'
              ? VirtualNode
              : never;
type NonNullKinds<Type> = Exclude<Type, 'null'>;
type OneKind<Kind> = [Kind] extends [never]
  ? never
  : [Kind] extends ['number' | 'integer']
    ? NumberNode
    : [Kind] extends ['string']
      ? StringNode
      : [Kind] extends ['boolean']
        ? BooleanNode
        : [Kind] extends ['object']
          ? ObjectNode
          : [Kind] extends ['array']
            ? ArrayNode
            : never;
type StripNull<Type extends readonly SchemaTypeName[]> = Type extends readonly [
  infer Head extends SchemaTypeName,
  ...infer Tail extends SchemaTypeName[],
]
  ? Head extends 'null'
    ? StripNull<Tail>
    : readonly [Head, ...StripNull<Tail>]
  : readonly [];
type InferType<Type> = Type extends readonly [
  SchemaTypeName,
  ...SchemaTypeName[],
]
  ? [NonNullKinds<Type[number]>] extends [never]
    ? NullNode
    : [OneKind<NonNullKinds<Type[number]>>] extends [never]
      ? UnionNode<
          StripNull<Type> extends UnionSchemaType
            ? StripNull<Type>
            : UnionSchemaType,
          'null' extends Type[number] ? true : false
        >
      : OneKind<NonNullKinds<Type[number]>>
  : Type extends SchemaTypeName | 'virtual'
    ? KindNode<Type>
    : Type extends readonly string[]
      ? FieldNode
      : string extends Type
        ? FieldNode
        : never;
type InlineTypeKind<Type> = Type extends
  | 'string'
  | 'number'
  | 'integer'
  | 'boolean'
  | 'null'
  | 'object'
  | 'array'
  ? Type
  : Type extends readonly string[]
    ? [Exclude<Type[number], 'null'>] extends [never]
      ? 'null'
      : [Exclude<Type[number], 'null'>] extends ['object']
        ? 'object'
        : [Exclude<Type[number], 'null'>] extends ['array']
          ? 'array'
          : 'unsupported'
    : 'unsupported';
type InlineBranchKind<Branch> = Branch extends { $ref: unknown }
  ? 'unsupported'
  : Branch extends {
        controls: { active: unknown } | { discriminator: unknown };
      }
    ? 'unsupported'
    : Branch extends { type: infer Type }
      ? InlineTypeKind<Type>
      : 'unsupported';
type InlineHostNode<Kind> = 'unsupported' extends Kind
  ? FieldNode
  : 'object' extends Kind
    ? 'array' extends Kind
      ? never
      : [Exclude<Kind, 'object' | 'null'>] extends [never]
        ? ObjectNode
        : FieldNode
    : 'array' extends Kind
      ? [Exclude<Kind, 'array' | 'null'>] extends [never]
        ? ArrayNode
        : FieldNode
      : [Kind] extends ['null']
        ? NullNode
        : FieldNode;
type InferBranches<Branches> = Branches extends readonly [unknown, ...unknown[]]
  ? InlineHostNode<InlineBranchKind<Branches[number]>>
  : FieldNode;

/** Static node mapping; dynamic references and gates retain the full union. */
export type InferFieldNode<Schema> = Schema extends false
  ? never
  : Schema extends
        | { $ref: unknown }
        | { allOf: unknown }
        | { controls: { active: unknown } | { discriminator: unknown } }
    ? FieldNode
    : Schema extends { type: infer Type }
      ? InferType<Type>
      : Schema extends { oneOf: infer Branches }
        ? InferBranches<Branches>
        : Schema extends { anyOf: infer Branches }
          ? InferBranches<Branches>
          : Schema extends { const: infer Value }
            ? [LiteralKind<Value>] extends [never]
              ? never
              : OneKind<LiteralKind<Value>>
            : Schema extends { enum: infer Values }
              ? Values extends readonly []
                ? never
                : Values extends readonly [unknown, ...unknown[]]
                  ? OneKind<LiteralKind<Values[number]>>
                  : FieldNode
              : FieldNode;
