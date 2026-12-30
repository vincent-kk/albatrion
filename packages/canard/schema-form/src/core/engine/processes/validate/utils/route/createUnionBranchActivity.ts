import { EMPTY_ARRAY } from '@winglet/common-utils/constant';

import { bindPointerTemplate } from '@/schema-form/helpers/jsonPointer';

import type { SchemaFragment } from '../../../../structures/blueprint';
import type { FieldNodeRecord } from '../../../../structures/record';
import { getCommittedDeclarationKey } from '../../../../foundations/utils/controls/getCommittedDeclarationKey';
import { collectConditionalTemplates } from './createUnionBranchActivity/collectConditionalTemplates';
import { prepareDeclarationEvidence } from './createUnionBranchActivity/prepareDeclarationEvidence';

/** Selected declarations and conditional branches for one live data host. */
interface HostActivity {
  /** Direct IDs preserve host-overlay evidence. */
  ids: readonly number[];
  /** Child declarations retain branch evidence when the host has no overlay. */
  branches?: Set<string>;
  /** The addresses of the conditions told from the host that hold; undefined on a tree without an engine. */
  held?: readonly string[];
}

/**
 * Index committed branch evidence lazily within each issue's live occurrence.
 * @param root - Live tree whose committed declarations and template metadata agree.
 * @returns A per-pass predicate that ignores detached records and never evaluates gates.
 */
export const createUnionBranchActivity = <Self extends FieldNodeRecord<Self>>(
  root: Self,
): ((fragment: SchemaFragment, node: Self) => boolean) => {
  const hosts = new Map<Self, HostActivity>();
  let preparation:
    | {
        conditional: ReturnType<typeof collectConditionalTemplates>;
        evidence: ReturnType<typeof prepareDeclarationEvidence>;
      }
    | undefined;
  const visited = new Map<Self, readonly number[]>();
  const runtime = root.runtime;
  const getActivity = (node: Self): HostActivity => {
    let activity = hosts.get(node);
    if (!activity)
      hosts.set(
        node,
        (activity = {
          ids: visited.get(node) ?? EMPTY_ARRAY,
          held: runtime.readHeldConditions?.(node),
        }),
      );
    return activity;
  };
  return (fragment, node) => {
    const committed = runtime.committedDeclarationIds;
    if (runtime.settlementState === undefined && !committed?.size) return false;
    let host: Self | null = node;
    while (
      host &&
      host.blueprintNode.path !== fragment.hostPath &&
      bindPointerTemplate(fragment.hostPath, host.path) !== host.path
    )
      host = host.__parent__;
    if (!host) return false;
    if (!visited.has(host)) {
      preparation ??= {
        conditional: collectConditionalTemplates(runtime.blueprint),
        evidence: prepareDeclarationEvidence(runtime.blueprint),
      };
      const pending = [host];
      while (pending.length) {
        const current = pending.pop()!;
        if (visited.has(current)) continue;
        for (const child of current.children ?? [])
          if (preparation.conditional.has(child.blueprintNode))
            pending.push(child);
        const selected =
          current.__selectedDeclarationIds__ ??
          committed?.get(getCommittedDeclarationKey(current)) ??
          EMPTY_ARRAY;
        const placed = runtime.readPlacedDeclarationIds?.(current);
        // The fragments bound at the node are those of its template, the conditions around it those of its place.
        const ids = placed ? [...selected, ...placed] : selected;
        visited.set(current, ids);
        const activity = hosts.get(current);
        if (activity) activity.ids = ids;
        for (const id of placed ?? selected) {
          for (const binding of preparation.evidence.get(id) ?? EMPTY_ARRAY) {
            let owner: Self | null = current;
            for (let step = 0; owner && step < binding.distance; step++)
              owner = owner.__parent__;
            if (!owner) continue;
            const activity = getActivity(owner);
            // The declaration has the conditions of every way to it, and those of a closed way hold no branch open.
            if (activity.held?.includes(binding.gatePath) === false) continue;
            const branches = (activity.branches ??= new Set());
            branches.add(binding.schemaPath);
          }
        }
      }
    }
    const activity = getActivity(host);
    return (
      activity.branches?.has(fragment.schemaPath) === true ||
      fragment.declares.some((id) => activity.ids.includes(id)) ||
      fragment.overlays.some((id) => activity.ids.includes(id))
    );
  };
};
