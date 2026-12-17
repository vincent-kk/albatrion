import type { BudgetDeclaration } from './budgetParticipant';

 /** A data place in typed address order. A property name stays a string even when it spells an index. */
export type ReactionPath = readonly (string | number)[];

/** One first charge of a declaration, with its frozen address. Object identity identifies its volume group. */
export interface ReactionOrigin {
  /** The origin's data path at the first charge. */
  readonly path: ReactionPath;
  /** The layer of the first charge. */
  readonly layer: number;
}

/** The two coordinates inherited for one authored declaration. */
export interface ReactionCharge {
  /** Maximum chain count on the lineage. */
  readonly count: number;
  /** Least first-charge origin. */
  readonly origin: ReactionOrigin;
}

/** Sparse lineage indexed by authored schema path. */
export type ReactionAncestry = ReadonlyMap<string, ReactionCharge>;

/** Counts for one settlement, including lifetimes that have since detached. */
export interface ReactionLedger {
  /** The incorporated charges of each lifetime. */
  readonly owners: Map<number, ReactionAncestry>;
  /** Used volume of each origin and declaration group. Each origin object belongs to a single declaration. */
  readonly groups: Map<ReactionOrigin, number>;
}

/** One rule instance in the firing layer. */
export interface ReactionRequest {
  /** Lifetime coordinate, stable throughout the settlement. */
  readonly owner: number;
  /** Data address in the frozen layer. */
  readonly path: ReactionPath;
  /** Address of the enclosing lifetime when the request names a newly materialized place. */
  readonly ownerPath?: ReactionPath;
  /** Authored address of the declaration. */
  readonly schemaPath: string;
  /** Rank of the declaration in authored order. */
  readonly rank: number;
  /** Creator lineage of this lifetime. */
  readonly inherited?: ReactionAncestry;
}

/** A firing request that carries the attached declaration through the admission ledger. */
export type BoundReactionRequest = ReactionRequest & BudgetDeclaration;

/** A refused member of an injection layer. */
export interface RefusedReaction<Request extends ReactionRequest> {
  /** The original request. */
  readonly request: Request;
  /** The origin for a volume refusal. */
  readonly origin?: ReactionOrigin;
}
