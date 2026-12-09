import type { ProjectedField } from '../../../../settle/solve/types/projectedField';

/** A container's liveness and public children, as `pointer live` joined by `, `. */
export interface ContainerChildren {
  readonly isLive: boolean;
  readonly children: string;
}

/** One repairProjection call: whether its state carried a checkpoint, and the containers it changed. */
export interface RepairRecord {
  readonly checkpoint: boolean;
  /** Containers of the previous tree whose field object the repair replaced, by pointer. */
  readonly before: Map<string, ContainerChildren>;
  /** The same addresses in the repaired tree. */
  readonly after: Map<string, ContainerChildren>;
}

/** One container that readCheckpointContainer served from the preceding rows. */
export interface ServedRecord {
  readonly pointer: string;
  /** Read the served field's public children; called after the Solve, so the walk stays lazy. */
  readonly children: () => string[];
}

/** Records of the repairs and served containers since the last `take`. */
export const staleRowsProbe = {
  repairs: [] as RepairRecord[],
  served: [] as ServedRecord[],
  reset() {
    this.repairs = [];
    this.served = [];
  },
  take() {
    const taken = { repairs: this.repairs, served: this.served };
    this.reset();
    return taken;
  },
};

const describeChildren = (field: ProjectedField): ContainerChildren => ({
  isLive: field.isLive,
  children: field.children.map((child) => `${child.pointer} ${child.isLive}`).join(', '),
});

/**
 * Pair the two trees from their roots and record every container whose field object changed;
 * a shared field object is an unchanged subtree and is not opened, so lazy children stay lazy.
 * @param before - Projection the repair received
 * @param after - Projection the repair returned
 * @returns The changed containers of each tree, by pointer
 */
export function diffRepairedContainers(before: ProjectedField, after: ProjectedField) {
  const previous = new Map<string, ContainerChildren>();
  const next = new Map<string, ContainerChildren>();
  const stack: [ProjectedField | undefined, ProjectedField | undefined][] = [[before, after]];
  while (stack.length > 0) {
    const [left, right] = stack.pop()!;
    if (left === right) continue;
    const leftChildren = left?.children ?? [];
    const rightChildren = right?.children ?? [];
    if (leftChildren.length === 0 && rightChildren.length === 0) continue;
    if (left) previous.set(left.pointer, describeChildren(left));
    if (right) next.set(right.pointer, describeChildren(right));
    const byPointer = new Map(rightChildren.map((child) => [child.pointer, child]));
    for (const child of leftChildren) {
      stack.push([child, byPointer.get(child.pointer)]);
      byPointer.delete(child.pointer);
    }
    for (const child of byPointer.values()) stack.push([undefined, child]);
  }
  return { before: previous, after: next };
}
