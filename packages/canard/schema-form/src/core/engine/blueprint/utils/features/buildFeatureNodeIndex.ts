import { map as mapArray } from '@winglet/common-utils/array';

import type { Optional } from '@aileron/declare';

import { STATE_CONTROL_KEYS } from '@/schema-form/constants/reservedSchemaKeys';
import { JSONPointer as $ } from '@/schema-form/helpers/jsonPointer';

import { CONTROL_KEY } from '../../../constants/controlKey';
import { getFragmentOwnerPaths } from '../../../utils/controls/getFragmentOwnerPaths';
import {
  type ValidatedControls,
  readValidatedControls,
} from '../../../utils/controls/readValidatedControls';
import type { Blueprint } from '../../types/blueprint';
import type { BlueprintNode } from '../../types/node';
import { collectDerivedChildTargets } from './collectDerivedChildTargets';
import { hasStoredDerivation } from './hasStoredDerivation';

/** Local control groups whose declared values can differ from the default keys. */
const hasStateKeys = (controls: Optional<ValidatedControls>): boolean => {
  if (controls === undefined) return false;
  for (let index = 0; index < STATE_CONTROL_KEYS.length; index++)
    if (controls[STATE_CONTROL_KEYS[index]] !== undefined) return true;
  return false;
};

/**
 * Index possible state and watch targets without selecting gates or reading values.
 * @param blueprint - Completed finite graph, including recursive and array templates
 * @param start - First template absent from the index.
 * @param index - Mutable memberships from the earlier templates, when any.
 * @returns Static bounds keyed by template identity and parent-addressed child name
 */
export const buildFeatureNodeIndex = (
  blueprint: Blueprint,
  start = 0,
  index = {
    stateKeyNodes: new Set<number>(),
    stateKeyChildren: new Map<number, Set<string>>(),
    watchNodes: new Set<number>(),
    derivedNodes: new Set<number>(),
    getDerivedChildren: createDerivedChildrenIndex(),
  },
) => {
  const { stateKeyNodes, stateKeyChildren, watchNodes, derivedNodes } = index;
  for (let position = start; position < blueprint.nodes.length; position++) {
    const node = blueprint.nodes[position];
    const targets = new Set<string>();
    const children = [
      ...node.childEntries,
      ...(node.prefixItems ?? []).flatMap((item, index) =>
        mapArray(node.prefixItemCandidates?.[index] ?? [item], (child) => ({
          name: '' + index,
          node: child,
          declarations: child.declarations,
        })),
      ),
      ...mapArray(
        node.itemCandidates ?? (node.item ? [node.item] : []),
        (item) => ({
          name: $.Wildcard,
          node: item,
          declarations: item.declarations,
        }),
      ),
    ];
    const buildOwners = () =>
      mapArray(children, (child) => {
        const paths = new Set<string>();
        for (const declaration of child.node.declarations)
          for (const path of getFragmentOwnerPaths(declaration.schemaPath))
            paths.add(path);
        return paths;
      });
    let owners: Optional<readonly ReadonlySet<string>[]>;
    for (const declaration of node.declarations) {
      if (
        declaration.isValidationOnly ||
        typeof declaration.schema !== 'object'
      )
        continue;
      const schema = declaration.schema;
      const controls = readValidatedControls(schema);
      if (
        schema.readOnly === true ||
        (declaration.scope === 'node' && hasStateKeys(controls))
      )
        stateKeyNodes.add(node.id);
      if (!controls) continue;
      if (declaration.scope === 'node' && hasStoredDerivation(controls))
        derivedNodes.add(node.id);
      if (
        declaration.scope === 'node' &&
        Reflect.get(controls, CONTROL_KEY.watch) !== undefined
      )
        watchNodes.add(node.id);
      if (declaration.scope === 'fragment' && hasStateKeys(controls))
        for (let index = 0; index < children.length; index++)
          if ((owners ??= buildOwners())[index].has(declaration.schemaPath))
            targets.add(children[index].name);
      const groups = controls.fields;
      if (groups)
        for (const group of groups) {
          if (!group || !hasStateKeys(group.controls)) continue;
          for (const name of group.targets)
            if (name !== undefined) targets.add(name);
        }
    }
    for (const child of children)
      for (const declaration of child.declarations) {
        if (
          declaration.isValidationOnly ||
          declaration.scope !== 'node' ||
          typeof declaration.schema !== 'object'
        )
          continue;
        const controls = readValidatedControls(declaration.schema);
        if (declaration.schema.readOnly === true || hasStateKeys(controls))
          stateKeyNodes.add(child.node.id);
        if (controls && Reflect.get(controls, CONTROL_KEY.watch) !== undefined)
          watchNodes.add(child.node.id);
      }
    if (targets.size) stateKeyChildren.set(node.id, targets);
  }
  return index;
};

/** Index each finite template's child address flags when its data is first read. */
function createDerivedChildrenIndex() {
  const children = new WeakMap<BlueprintNode, ReadonlySet<string | number | null>>();
  return (host: BlueprintNode) => {
    let targets = children.get(host);
    if (!targets) {
      host.materializeChildren?.();
      targets = collectDerivedChildTargets(host);
      children.set(host, targets);
    }
    return targets;
  };
}
