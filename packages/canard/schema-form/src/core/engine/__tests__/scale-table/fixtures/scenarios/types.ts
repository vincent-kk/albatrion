import type { AuthoredSchema } from '../../../../foundations/types/jsonSchema';

/** Public node methods shared by the generations, with optional capabilities. */
export interface ScenarioNode {
  /** Locate a node by absolute pointer. */
  find(path: string): ScenarioNode | null | undefined;
  /** Replace the node input using the engine's default write option. */
  setValue(value: unknown): void;
  /** Read the currently committed value. */
  readonly value: unknown;
  /** Add a listener to the node's public event stream. */
  subscribe(listener: () => void): () => void;
  /** Insert an item before a zero-based position if supported. */
  insert?(index: number, value: number): unknown;
  /** Restore the subtree's load snapshot if supported. */
  resetSubtree?(): void;
  /** Group synchronous writes in the current engine. */
  batch?(run: () => void): void;
}

/** Mounted engine surface supplied by the source fixture or a frozen bundle adapter. */
export interface ScenarioEngine {
  /** Build and mount the authored form with its initial input and context. */
  create(
    schema: AuthoredSchema,
    initialValue: unknown,
    context?: Readonly<Record<string, unknown>>,
  ): ScenarioNode;
  /** Change the Form binding's context. */
  setContext?(
    root: ScenarioNode,
    context: Readonly<Record<string, unknown>>,
  ): void;
  /** Write each member to 1 and commit the group through the generation's batch API. */
  writeBatch?(root: ScenarioNode, members: readonly ScenarioNode[]): void;
  /** Drain deferred work when the generation uses asynchronous publication. */
  settle?(): Promise<void>;
}

/** One scenario instance at a selected positive size. */
export interface Scenario {
  /** One line recording the workload's growing and fixed dimensions. */
  readonly description: string;
  /** Minimum listeners that must fire in the harness's capability check. */
  readonly expectedDeliveries?: number;
  /** Authored schema evaluated by both instruments. */
  readonly schema: AuthoredSchema;
  /** Input supplied for the initial load. */
  readonly initialValue: unknown;
  /** Initial binding context, when used. */
  readonly context?: Readonly<Record<string, unknown>>;
  /** Prepare one operation without counting or timing the settled mount. */
  prepare?(
    root: ScenarioNode,
    engine: ScenarioEngine,
    listener: () => void,
  ): () => void;
}
