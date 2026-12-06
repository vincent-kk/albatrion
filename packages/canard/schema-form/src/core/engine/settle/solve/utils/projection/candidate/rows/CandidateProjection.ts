import type { FieldPath } from '../../../../../types/address';
import type { SolveInput } from '../../../../../types/solve';
import type { ProjectionRecipes } from '../../recipes/projectionRecipe';
import { OccurrenceFlag } from './CheckpointRow';
import type { CheckpointVersion } from './CheckpointRows';
import { sameIdentityContainer } from '../../../identity/sameIdentityContainer';

/** Reached paths keep named and numeric positions distinct. */
export interface CandidateReach {
  /** Descendant routes reached beneath this occurrence. */
  children?: Map<FieldPath[number], CandidateReach>;
  /** All descendants consume a changed binding. */
  all?: true;
}

/** One Solve's reached routes over the selected and discovery page versions. */
export class CandidateProjection {
  /** Reprojection evidence is limited to observers of this Solve. */
  readonly recipes: ProjectionRecipes = new WeakMap();
  /** Whether changed binding geometry reaches the demand relation. */
  private __hasGeometryEdit__ = false;
  /** Private geometry supplied by an earlier discovery round. */
  private __discoveredPages__: CheckpointVersion | undefined;
  /** Current typed frontier of source and discovery edits. */
  reach: CandidateReach = {};

  /**
   * Start from the selected version even while a diagnostic is displayed.
   * @param predecessor - Last installed comparison pages or absence before a cold load
   */
  constructor(readonly predecessor?: CheckpointVersion) {}

  /** Whether the projector reached a changed equation or child range. */
  get hasGeometryEdit(): boolean {
    return this.__hasGeometryEdit__;
  }

  /** Pages that the next layout can patch. */
  get pages(): CheckpointVersion | undefined {
    return this.__discoveredPages__ ?? this.predecessor;
  }

  /**
   * Use the private predecessor after a discovery round changes the layout.
   * @param pages - Sealed geometry after the preceding round
   */
  useDiscoveredPages(pages: CheckpointVersion | undefined): void {
    this.__discoveredPages__ = pages;
  }

  /**
   * Reconcile installed and invocation-local source edits at their typed routes.
   * @param input - Installed sources and accumulated journals of this Solve
   */
  begin(input: SolveInput): void {
    this.reach = {};
    const { predecessor } = this;
    if (!predecessor) return;
    const { installedEdits, edits } = input.canonicalBindings ?? {};
    for (const journal of [installedEdits, edits])
      for (const [slot, source] of journal ?? []) {
        const address = predecessor.slots.get(slot);
        const row = address === undefined ? undefined : predecessor.rows.read(address);
        if (row && row.source === source && source !== undefined &&
          !(row.flags & OccurrenceFlag.RequiresProjection)) continue;
        const previousPath = row?.address.path;
        if (previousPath) this.mark(previousPath);
        if (source && !sameIdentityContainer(source.path, previousPath)) this.mark(source.path);
      }
    for (const { path } of input.provenance) this.mark(path);
    for (const { path } of input.callerProvenance ?? []) this.mark(path);
    for (const { source } of input.strategyOpenings?.values() ?? [])
      this.mark(source.path, true);
    for (const slot of input.terminalSources?.keys() ?? []) {
      const address = predecessor.slots.get(slot);
      const row = address === undefined ? undefined : predecessor.rows.read(address);
      if (row) this.mark(row.address.path, true);
    }
  }

  /** Start the next layout with only its own geometry verdict. */
  openLayout(): void {
    this.__hasGeometryEdit__ = this.pages === undefined;
  }

  /** Record new graph-visible geometry at a route reached by the projector. */
  markGeometryEdit(): void {
    this.__hasGeometryEdit__ = true;
  }

  /** Reset the consumed edit frontier before discovering new reached routes. */
  advanceLayout(): void {
    this.reach = {};
  }

  /**
   * Reach a typed path and its ancestors.
   * @param path - Source or discovery address
   * @param all - Whether to invalidate every descendant binding
   */
  mark(path: FieldPath, all = false): void {
    let route = this.reach;
    for (const token of path) {
      const children = route.children ??= new Map();
      let child = children.get(token);
      if (!child) children.set(token, (child = {}));
      route = child;
    }
    if (all) route.all = true;
  }
}
