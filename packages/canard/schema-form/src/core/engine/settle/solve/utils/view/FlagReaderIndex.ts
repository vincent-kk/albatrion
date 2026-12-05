import { appendSegment, readParentPointerEnd } from '@/schema-form/helpers/jsonPointer';

import type { InstanceId } from '../../../types/address';
import { CheckpointRadix } from '../projection/candidate/rows/CheckpointRadix';

/** Paths whose readers must run once even with no data edit. */
const ALWAYS = '\0volatile';
const CONTEXT = '\0context';
const SHARED = '\0shared';

type Owners = CheckpointRadix<InstanceId>;

/** Reverse flag dependencies keyed by stable occurrence and by resolved pointer. */
export class FlagReaderIndex {
  private __paths__: CheckpointRadix<Owners>;
  private __owners__: CheckpointRadix<readonly string[]>;

  /**
   * Share the selected version's immutable dependency and occurrence pages.
   * @param previous - Sealed reader membership from the preceding layout
   */
  constructor(previous?: FlagReaderIndex) {
    this.__paths__ = previous?.__paths__ ?? new CheckpointRadix();
    this.__owners__ = previous?.__owners__ ?? new CheckpointRadix();
  }

  /**
   * Withdraw every stale edge for one visited or retired occurrence.
   * @param instance - Lifetime that no longer owns these dependencies
   */
  forget(instance: InstanceId): void {
    const key = String(instance);
    const paths = this.__owners__.get(key);
    if (!paths) return;
    for (const path of paths) {
      const owners = this.__paths__.get(path)?.with(key, undefined);
      this.__paths__ = this.__paths__.with(path, owners?.size ? owners : undefined);
    }
    this.__owners__ = this.__owners__.with(key, undefined);
  }

  /**
   * Add the resolved addresses of a real flag expression.
   * @param instance - Occurrence receiving the expression result
   * @param host - Selected address whose lifetime the expression observes
   * @param reads - Resolved data reads from the successful proof
   * @param stability - Reason this occurrence must run on any Solve, if present
   */
  record(
    instance: InstanceId, host: string, reads: readonly { readonly path: string }[],
    stability?: 'context' | 'opaque' | 'shared',
  ): void {
    const key = String(instance);
    const paths = this.__owners__.get(key) ?? [];
    const next = [...paths];
    for (const path of [host, ...reads.map(({ path }) => path),
      ...(stability ? [stability === 'context' ? CONTEXT : stability === 'shared' ? SHARED : ALWAYS] : [])]) {
      if (next.includes(path)) continue;
      next.push(path);
      const owners = this.__paths__.get(path) ?? new CheckpointRadix<InstanceId>();
      this.__paths__ = this.__paths__.with(path, owners.with(key, instance));
    }
    this.__owners__ = this.__owners__.with(key, next);
  }

  /**
   * Find affected occurrences by prefix or exact address, including per-Solve invocations.
   * @param changes - Current addresses whose value, subtree or visibility changed
   * @returns Earliest-independent occurrence IDs to place back in preorder.
   */
  affected(changes: Iterable<{ readonly pointer: string; readonly subtree: boolean }>): ReadonlySet<InstanceId> {
    const instances = new Set<InstanceId>();
    const add = (owners?: Owners) => { for (const [, id] of owners?.entries() ?? []) instances.add(id); };
    add(this.__paths__.get(ALWAYS));
    add(this.__paths__.get(CONTEXT));
    for (const [key, instance] of this.__paths__.get(SHARED)?.entries() ?? []) {
      instances.add(instance);
      for (const path of this.__owners__.get(key) ?? []) add(this.__paths__.get(path));
    }
    for (const { pointer, subtree } of changes) {
      for (let end = pointer.length;; end = readParentPointerEnd(pointer, end)) {
        add(this.__paths__.get(pointer.slice(0, end)));
        if (!end) break;
      }
      if (subtree)
        for (const [, owners] of this.__paths__.entries(appendSegment(pointer, ''), pointer + '0')) add(owners);
    }
    return instances;
  }
}
