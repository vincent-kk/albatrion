import { isArray } from '@winglet/common-utils/filter';

import { FormErrorCode, SchemaFormError } from '@/schema-form/errors';
import { joinPointer } from '@/schema-form/helpers/jsonPointer';

import type { FieldPath } from '../../../types/address';
import type { ModelValue } from '../../../types/modelData';
import type { LineageCounts } from '../../../types/solve';
import type { SourceInstall } from '../../../types/sourceInstall';
import type { Write, WriteTarget } from '../../../types/write';
import type { WriteAllocations, WriteStep } from '../../../types/writeStep';
import { boundSuppliedInput } from '../../../utils/loadProtection/boundSuppliedInput';
import { fillProtectedValue } from '../../../utils/loadProtection/fillProtectedValue';
import { isLoadScope } from '../../../utils/loadProtection/isLoadScope';
import { readProtectedValue } from '../../../utils/loadProtection/readProtectedValue';
import { isPlainValueObject } from '../../../utils/readings/isPlainValueObject';
import { isWithinPath } from '../../../utils/readings/isWithinPath';
import { readPathValue } from '../../../utils/readings/readPathValue';
import { sameModelValue } from '../../../utils/readings/sameModelValue';
import { installRawSource } from '../../../utils/sources/installRawSource';
import { readSlotStrategy } from '../../../utils/sources/readSlotStrategy';
import { CYCLIC_INPUT } from '../../../utils/writes/copyCallerInput';
import { isEqualWrite } from '../../../utils/writes/isEqualWrite';
import { isOmittedInjectValue } from '../../../utils/writes/isOmittedInjectValue';
import { collectSuppliedPaths } from '../budget/collectSuppliedPaths';
import { ensureWriteAncestors } from './ensureWriteAncestors';
import { mergeStepValue } from './mergeStepValue';
import { readWorkingMisfit } from './readWorkingMisfit';
import { readWorkingValue } from './readWorkingValue';
import { recordAddressedWrite } from './recordAddressedWrite';
import { resolveWritePath } from './resolveWritePath';

/**
 * Apply one raw write in its step's working overlay.
 * @param step - Scoped transactional source editor and prior readings
 * @param write - Caller input or a detached reaction result
 * @param lineage - Counts inherited by a created binding
 * @param forceLoad - Reset protection permits replacing even an equal published value
 * @param member - Expanded virtual member, preserving the original provenance
 * @returns Whether the target was valid, including when a valid write was dropped
 * @throws SchemaFormError `INVALID_VIRTUAL_NODE_VALUES` when a virtual group receives
 * neither `undefined` nor an array as long as its member list; nothing is committed
 */
export function applyStepWrite(
  step: WriteStep,
  write: Write,
  lineage: LineageCounts,
  forceLoad = false,
  member?: { readonly target: WriteTarget; readonly value: ModelValue },
): boolean {
  const incoming = member ? member.value : write.value;
  if (write.origin.kind === 'inject' && isOmittedInjectValue(incoming))
    return true;
  const slots: string[] = [];
  const gaps: WriteAllocations['gaps'][number][] = [];
  const recordAllocation = (slot: string) => {
    slots.push(slot);
  };
  const readWorking = (path: FieldPath) => readWorkingValue(step, path);
  const chain = resolveWritePath(
    step.blueprint,
    step.sources,
    step.baseline,
    readWorking,
    member?.target ?? write.target,
    recordAllocation,
  );
  const target = chain?.at(-1);
  if (!chain || !target) return false;
  const { template, source } = target;
  const path = source.path;
  if (incoming === CYCLIC_INPUT) {
    step.refuseValue?.(joinPointer(path.map(String)));
    return true;
  }
  if (template.kind === 'virtual') {
    const fields = template.fields ?? [];
    if (
      incoming !== undefined &&
      (!isArray(incoming) || incoming.length !== fields.length)
    ) {
      const pointer = joinPointer(path.map(String));
      throw new SchemaFormError(
        FormErrorCode.InvalidVirtualNodeValues,
        `Invalid virtual node values at ${pointer}`,
        { path: pointer, expected: fields.length, received: incoming },
      );
    }
    return fields.every((name, index) =>
      applyStepWrite(step, write, lineage, forceLoad, {
        target: { path: [...path.slice(0, -1), name] },
        value: incoming?.[index],
      }),
    );
  }
  const previous = readWorking(path);
  const coversLoad = step.load?.scopes.some((scope) =>
    isWithinPath(path, scope),
  );
  const bounded =
    write.origin.kind === 'inject' ||
    (write.origin.kind === 'caller' && !step.load)
      ? boundSuppliedInput(
          template,
          incoming,
          path,
          write.origin.kind === 'inject',
        )
      : undefined;
  const recursiveInputRefusal =
    write.origin.kind === 'default'
      ? write.origin.recursiveInputRefusal
      : bounded?.refusedPath;
  const proposedInput = bounded ? bounded.value : incoming;
  let proposed = proposedInput;
  if (
    step.load &&
    (coversLoad || isLoadScope(step.load, path)) &&
    step.readProtectionTypes &&
    write.origin.kind === 'inject'
  ) {
    const { load, readProtectionTypes } = step;
    for (let index = 1; index < chain.length; index++) {
      const parent = chain[index - 1];
      const held = readProtectedValue(
        load,
        parent.source.path,
        readProtectionTypes,
      );
      if (held === undefined) continue;
      const token = chain[index].source.path.at(-1);
      if (
        isArray(held) &&
        typeof token === 'number' &&
        token < Math.max(held.length, parent.template.prefixItems?.length ?? 0)
      )
        continue;
      if (isPlainValueObject(held) && typeof token === 'string') continue;
      return true;
    }
    const fill = fillProtectedValue(
      load,
      path,
      proposedInput,
      template,
      readProtectionTypes,
    );
    if (fill.isBlocked) return true;
    proposed = fill.value;
  }
  const merge =
    write.mode === 'merge'
      ? mergeStepValue(step, target, previous, proposed, recordAllocation)
      : undefined;
  const working = merge ? merge.value : proposed;
  if (step.addressedWrites)
    recordAddressedWrite(step.addressedWrites, path, proposed, write.mode);
  if (
    !forceLoad &&
    !recursiveInputRefusal &&
    isEqualWrite(previous, working, readWorkingMisfit(step, source))
  )
    return true;
  const writtenPaths: string[] = [];
  const isTerminal = merge
    ? merge.strategy === 'terminal'
    : readSlotStrategy(source, step.baseline, target.layouts) === 'terminal';
  const mode = isTerminal ? 'replace' : write.mode;
  const suppliedValue = isTerminal ? working : proposed;
  /** Register the canonical pointer only when the installer writes its source. */
  const recordSourceWrite = (address: FieldPath): void => {
    writtenPaths.push(joinPointer(address.map(String)));
  };
  const install: SourceInstall = {
    sources: step.sources,
    stepStartSources: step.stepStartSources,
    baseline: step.baseline,
    mode,
    resetsScope: forceLoad,
    recordSourceWrite,
    recordAllocation,
    recordArrayGap: (parent, start, end) => {
      gaps.push({ parent, start, end });
    },
    wasSuppliedInStep: ({ path }, includeDescendants) =>
      step.applied.some(({ suppliedPaths }) =>
        suppliedPaths.some(
          (earlier) =>
            (includeDescendants || earlier.length === path.length) &&
            isWithinPath(path, earlier),
        ),
      ),
  };
  ensureWriteAncestors(install, chain);
  installRawSource(
    install,
    template,
    source,
    suppliedValue,
    chain.at(-2)?.template,
    target.layouts,
    merge,
  );
  step.applied.push({
    write,
    ...(mode !== write.mode && { installedMode: mode }),
    path,
    value: working,
    suppliedValue,
    suppliedPaths: collectSuppliedPaths(path, suppliedValue),
    writtenPaths,
    recursiveInputRefusal,
    invalidatesDescendants:
      write.mode === 'replace' &&
      !sameModelValue(readPathValue(step.baseline.output, path), working),
    inheritedCounts: lineage,
    ...((slots.length || gaps.length) && { allocations: { slots, gaps } }),
  });
  return true;
}
