import { joinPointer } from '@/schema-form/helpers/jsonPointer';

import { isTestFieldNode } from '../../../../__tests__/fixtures/testFieldNode';
import type { BlueprintChildEntry, BlueprintNode } from '../../../blueprint';
import { find } from '../../../navigation';
import { getBlueprintNodeIdentity } from '../../../utils/nodeIdentity/getBlueprintNodeIdentity';
import type { SettlementState } from '../../types/settlementState';
import type { FieldSource } from '../../types/sourceState';
import { SettlementRecord } from '../../utils/modelState/SettlementRecord';
import { readInstalledSource } from '../../utils/sources/readInstalledSource';

/** One kept source of a template that no published field at its address uses, with that template. */
interface KeptSource {
  /** Mounted settlement state that holds the source. */
  state: SettlementState;
  /** Raw source stored at the inactive binding. */
  source: FieldSource;
  /** Template the binding was installed for. */
  template: BlueprintNode;
}

/**
 * Find the kept sources of one inactive address in the mounted settlement state.
 * A binding can hold data installed for another template than the field published there, so a
 * source counts as kept when no published field occupies its binding or that field uses another template.
 * @param root - Any record of the mounted form; its root holds the settlement state
 * @param path - Absolute path of the inactive candidate
 * @param token - Blueprint kind identity, including union folds; any kind when omitted
 * @returns Every kept source at the address, in the state's installation order
 */
const findKeptSources = (
  root: unknown,
  path: string,
  token?: string,
): KeptSource[] => {
  if (!isTestFieldNode(root)) throw new Error('Expected a node runtime record');
  const settlement = root.rootNode.runtime.settlementState;
  if (!(settlement instanceof SettlementRecord)) return [];
  const { state } = settlement;
  const live = new Set<string>();
  for (const field of (state.diagnostic ?? state.baseline).fields.values())
    if (field.slot !== undefined) live.add(field.slot);
  const occupant = find(root.rootNode, path);
  const kept: KeptSource[] = [];
  for (const source of state.sources.values()) {
    if (source.parentSlot === undefined) continue;
    if (joinPointer(source.path.map(String)) !== path) continue;
    const template = state.blueprint.nodes[source.template];
    if (live.has(source.slot) && occupant?.blueprintNode.id === template.id)
      continue;
    if (token !== undefined && getBlueprintNodeIdentity(template) !== token)
      continue;
    kept.push({ state, source, template });
  }
  return kept;
};

/**
 * Read the interpreted source tree an inactive candidate keeps.
 * @param root - Any record of the mounted form
 * @param path - Absolute path of the inactive candidate
 * @param token - Blueprint kind identity, including union folds
 * @returns The first kept source tree that holds a value, or undefined when none is kept
 */
export const readRetainedSlotSource = (
  root: unknown,
  path: string,
  token?: string,
): unknown => {
  for (const { state, source, template } of findKeptSources(
    root,
    path,
    token,
  )) {
    const value = readInstalledSource(
      state.sources,
      state.baseline,
      template,
      source,
    );
    if (value !== undefined) return value;
  }
  return undefined;
};

/**
 * Check whether an inactive candidate keeps data of its own, apart from separately kept descendants.
 * @param root - Any record of the mounted form
 * @param path - Absolute path of the inactive candidate
 * @param token - Blueprint kind identity, including union folds
 * @returns True when a kept array has contents, or another kept source has a scalar or an object envelope
 */
export const hasRetainedSlotOwnSource = (
  root: unknown,
  path: string,
  token?: string,
): boolean =>
  findKeptSources(root, path, token).some(({ state, source, template }) =>
    template.kind === 'array'
      ? readInstalledSource(state.sources, state.baseline, template, source) !==
        undefined
      : source.value !== undefined || source.object !== undefined,
  );

/**
 * Read the blueprint edge an inactive candidate is kept under.
 * @param root - Any record of the mounted form
 * @param path - Absolute path of the inactive candidate
 * @param token - Blueprint kind identity, including union folds
 * @returns The parent template's child entry for the kept template, or undefined when nothing is kept
 */
export const readRetainedSlotEntry = (
  root: unknown,
  path: string,
  token?: string,
): BlueprintChildEntry | undefined => {
  for (const { state, source, template } of findKeptSources(
    root,
    path,
    token,
  )) {
    const parent = state.sources.get(source.parentSlot!);
    const host = parent && state.blueprint.nodes[parent.template];
    const entry = host?.childEntries.find(
      ({ node }) => node.id === template.id,
    );
    if (entry) return entry;
  }
  return undefined;
};
