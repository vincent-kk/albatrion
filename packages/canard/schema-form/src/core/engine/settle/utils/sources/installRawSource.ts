import { isArray } from '@winglet/common-utils/filter';
import { hasOwnProperty } from '@winglet/common-utils/lib';

import type { BlueprintNode } from '../../../blueprint';
import type { FieldPath } from '../../types/address';
import type { ModelValue } from '../../types/modelData';
import type { SourceInstall } from '../../types/sourceInstall';
import type { SourceMerge } from '../../types/sourceMerge';
import type { FieldSource } from '../../types/sourceState';
import { isPlainValueObject } from '../readings/isPlainValueObject';
import { readObjectInputKeys } from '../writes/readObjectInputKeys';
import { appendArrayEntry } from './appendArrayEntry';
import { collectSourceSubtree } from './collectSourceSubtree';
import { discardItemSubtrees } from './discardItemSubtrees';
import { discardSourceSubtree } from './discardSourceSubtree';
import { findTemplate } from './findTemplate';
import { groupNamedStorageEntries } from './groupNamedStorageEntries';
import { installTerminalSource } from './installTerminalSource';
import { planOmittedObjectSource } from './planOmittedObjectSource';
import { readFixedPrefixLength } from './readFixedPrefixLength';
import { readInstallLayouts } from './readInstallLayouts';
import { readSlotStrategy } from './readSlotStrategy';
import { readObjectExtent } from './readObjectExtent';
import { readSourceAt } from './readSourceAt';
import { readSplitContainerLayout } from './readSplitContainerLayout';
import { readStorageEntries } from './readStorageEntries';
import { withOwnSource } from './withOwnSource';

/**
 * Install one already authorized raw payload at a known binding.
 * @param context - Working store and write extent; a merge keeps the unnamed keys of objects
 * only, so an array or a non-object value it names replaces that place whole
 * @param selected - Template admitting the binding before this write
 * @param target - Slot receiving the payload
 * @param input - Raw value to install, possibly an explicit clear
 * @param host - Enclosing layout that describes the alternatives of a named target
 * @param layouts - Every authored shape that may own child slots at the target
 * @param merge - Evaluated merge and the source changes it is allowed to install
 */
export function installRawSource(
  context: SourceInstall,
  selected: BlueprintNode,
  target: FieldSource,
  input: ModelValue,
  host?: BlueprintNode,
  layouts: readonly BlueprintNode[] = [selected],
  merge?: SourceMerge,
): void {
  if (selected.kind === 'virtual') return;
  const value = merge ? merge.value : input;
  const { sources, baseline, mode } = context;
  const previous =
    target.instance === undefined
      ? undefined
      : baseline.fields.get(target.instance);
  const strategy =
    merge?.strategy ?? readSlotStrategy(target, baseline, layouts);
  const layout = readSplitContainerLayout(selected, target.path, host, layouts);
  const isObject = isPlainValueObject(value);
  const isArrayValue = isModelArray(value);
  const template = isObject
    ? (layout?.object ?? selected)
    : isArrayValue
      ? (layout?.array ?? selected)
      : selected;
  const branches =
    merge?.object?.branches ?? readInstallLayouts(layouts, selected, strategy);
  if (strategy === 'terminal') {
    context.recordSourceWrite?.(target.path);
    installTerminalSource(sources, selected, target, value, layouts);
    return;
  }
  const source =
    target.template === template.id
      ? target
      : { ...target, template: template.id };
  context.recordSourceWrite?.(source.path);
  if (branches.length === 0) {
    sources.set(
      source.slot,
      withOwnSource(source, {
        storage: 'whole',
        value: merge?.object?.stored ?? value,
      }),
    );
    return;
  }
  const clearOmissions = mode === 'replace';
  const terminalObject =
    previous && !previous.hasChildLayout && isPlainValueObject(previous.value)
      ? previous.value
      : undefined;
  let inputKeys: ReturnType<typeof readObjectInputKeys> | undefined;
  let rawExtras: { value: ModelValue; index: number }[] | undefined;
  if (isObject) {
    if (!merge?.object)
      for (const branch of branches) branch.materializeChildren?.();
    inputKeys = merge?.object
      ? undefined
      : readObjectInputKeys(value, branches);
    const extras =
      inputKeys &&
      Object.fromEntries(
        [...inputKeys].flatMap(([key, candidates]) => {
          if (candidates !== undefined) return [];
          const entry = value[key];
          return entry !== undefined ? [[key, entry] as const] : [];
        }),
      );
    const object =
      merge?.object?.stored ??
      (mode === 'fill' && previous?.isMisfit !== true
        ? { ...source.object, ...extras }
        : (extras ?? {}));
    sources.set(
      source.slot,
      withOwnSource(source, {
        storage: 'split',
        rawContainer: 'object',
        value: undefined,
        object,
      }),
      readObjectExtent(source, object),
    );
    if (context.isDeparture) return;
    if (
      clearOmissions ||
      (mode === 'merge' &&
        previous?.isArrayBranch &&
        source.rawContainer === 'array')
    )
      discardItemSubtrees(context, branches, source, 0, layout !== undefined);
    if (merge?.object) {
      for (const child of merge.object.children)
        installRawSource(
          context,
          child.template,
          child.source,
          child.merge.value,
          template,
          child.layouts,
          child.merge,
        );
      return;
    }
  } else if (isArrayValue) {
    for (const branch of branches) branch.materializeChildren?.();
    rawExtras = [];
    sources.set(
      source.slot,
      withOwnSource(
        source,
        {
          storage: 'split',
          rawContainer: 'array',
          value: undefined,
          array: { length: value.length, rawExtras },
        },
        context.isDeparture ? undefined : value.length,
      ),
    );
  } else {
    sources.set(
      source.slot,
      withOwnSource(source, { storage: 'split', value }),
    );
    if (!context.isDeparture && mode !== 'fill')
      discardItemSubtrees(context, branches, source, 0, layout !== undefined);
  }
  const installsNamedChildren =
    !context.isDeparture && (isObject || mode !== 'fill');
  const clearsUnnamedChildren = isObject ? clearOmissions : mode !== 'fill';
  const childContext: SourceInstall =
    isArrayValue && mode === 'merge'
      ? { ...context, mode: 'replace' }
      : context;
  if (installsNamedChildren)
    for (const [name, entries] of groupNamedStorageEntries(branches)) {
      const path: FieldPath = appendArrayEntry(source.path, name);
      const node =
        isObject || isArrayValue
          ? findTemplate(
              template,
              path,
              source.slot,
              sources,
              baseline,
              entries,
            )
          : entries[0].node;
      if (!node) continue;
      const child = readSourceAt(
        sources,
        node,
        path,
        source,
        isObject && inputKeys?.has(name) ? context.recordAllocation : undefined,
      );
      const childLayouts = entries.map(({ node }) => node);
      if (isObject && inputKeys?.has(name)) {
        installRawSource(
          childContext,
          node,
          child,
          value[name],
          template,
          childLayouts,
        );
        continue;
      }
      if (!clearsUnnamedChildren) continue;
      const omitted = planOmittedObjectSource(
        context,
        child,
        terminalObject !== undefined && hasOwnProperty(terminalObject, name),
        !isArrayValue,
      );
      if (omitted === 'clear')
        installRawSource(
          childContext,
          node,
          child,
          undefined,
          template,
          childLayouts,
        );
      else if (omitted === 'restore' && context.stepStartSources) {
        const prior = collectSourceSubtree(
          context.stepStartSources,
          node,
          child.slot,
          childLayouts,
        );
        discardSourceSubtree(sources, node, child.slot, childLayouts);
        for (const record of prior) sources.set(record.slot, record);
        context.recordSourceWrite?.(child.path);
      }
    }
  if (isArrayValue && rawExtras) {
    const whole: SourceInstall =
      mode === 'merge' ? { ...context, mode: 'replace' } : context;
    const installedLength = Math.max(
      readFixedPrefixLength(branches),
      value.length,
    );
    if (!context.isDeparture)
      discardItemSubtrees(context, branches, source, value.length);
    for (let index = 0; index < installedLength; index++) {
      const path = appendArrayEntry(source.path, index);
      const entries = readStorageEntries(branches, index);
      const item = findTemplate(
        template,
        path,
        source.slot,
        sources,
        baseline,
        entries,
      );
      if (!item) {
        if (index < value.length)
          rawExtras.push({ index, value: value[index] });
        continue;
      }
      const child = readSourceAt(
        sources,
        item,
        path,
        source,
        index < value.length ? context.recordAllocation : undefined,
      );
      const childLayouts = entries.map(({ node }) => node);
      if (context.isDeparture && sources.has(child.slot)) continue;
      if (index >= value.length) {
        const wasLive =
          child.instance !== undefined && baseline.fields.has(child.instance);
        if (
          whole.mode === 'replace' &&
          (wasLive || context.resetsScope || context.wasSuppliedInStep?.(child))
        )
          installRawSource(
            whole,
            item,
            child,
            undefined,
            template,
            childLayouts,
          );
        continue;
      }
      installRawSource(
        whole,
        item,
        child,
        value[index],
        template,
        childLayouts,
      );
    }
  }
}

/**
 * Narrow immutable array values as well as ordinary arrays.
 * @param value - Model value after excluding the branch's object envelope
 * @returns Whether the value owns positioned entries
 */
function isModelArray(value: ModelValue): value is readonly ModelValue[] {
  return isArray(value);
}
