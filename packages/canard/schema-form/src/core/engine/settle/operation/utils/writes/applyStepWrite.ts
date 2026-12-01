import { isArray } from '@winglet/common-utils/filter';

import { FormErrorCode, SchemaFormError } from '@/schema-form/errors';
import { joinPointer } from '@/schema-form/helpers/jsonPointer';

import type { FieldPath } from '../../../types/address';
import type { ModelValue } from '../../../types/modelData';
import type { LineageCounts } from '../../../types/solve';
import type { Write, WriteTarget } from '../../../types/write';
import type { WriteStep } from '../../../types/writeStep';
import { fillProtectedValue } from '../../../utils/loadProtection/fillProtectedValue';
import { isLoadScope } from '../../../utils/loadProtection/isLoadScope';
import { readProtectedValue } from '../../../utils/loadProtection/readProtectedValue';
import { isModelValue } from '../../../utils/readings/isModelValue';
import { isWithinPath } from '../../../utils/readings/isWithinPath';
import { readPathValue } from '../../../utils/readings/readPathValue';
import { sameModelValue as equalWorkingValue } from '../../../utils/readings/sameModelValue';
import { installRawSource } from '../../../utils/sources/installRawSource';
import { markItemInput } from '../../../utils/sources/markItemInput';
import { mergeObjectValue } from '../../../utils/writes/mergeObjectValue';
import { boundSuppliedInput } from '../budget/boundSuppliedInput';
import { collectSuppliedPaths } from '../budget/collectSuppliedPaths';
import { ensureWriteAncestors } from './ensureWriteAncestors';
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
  if (!isModelValue(incoming, write.origin.kind === 'caller')) return false;
  const readWorking = (path: FieldPath) => readWorkingValue(step, path);
  const chain = resolveWritePath(
    step.blueprint,
    step.sources,
    step.baseline,
    readWorking,
    member?.target ?? write.target,
  );
  const target = chain?.at(-1);
  if (!chain || !target) return false;
  const { template, source } = target;
  const path = source.path;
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
  const loaded = step.load && isLoadScope(step.load, path);
  const bounded =
    write.origin.kind === 'caller' && !step.load
      ? boundSuppliedInput(template, incoming, path)
      : undefined;
  const proposedInput = bounded ? bounded.value : incoming;
  const proposed =
    step.load && loaded && !forceLoad
      ? fillProtectedValue(step.load, path, proposedInput, template)
      : proposedInput;
  const working =
    write.mode === 'merge'
      ? mergeObjectValue(previous, proposed, target.layouts)
      : proposed;
  if (
    step.load &&
    !forceLoad &&
    chain
      .slice(0, -1)
      .some(({ source }) => readProtectedValue(step.load, source.path) === null)
  )
    return true;
  if (step.addressedWrites)
    recordAddressedWrite(step.addressedWrites, path, proposed, write.mode);
  if (
    !forceLoad &&
    !bounded?.refusedPath &&
    equalWorkingValue(previous, working)
  )
    return true;
  /** Record effective input for a current fold without saving its previous payload. */
  const markSuppliedFold = (source: typeof target.source): void => {
    if (source.isCurrentItemFold) step.suppliedItemSlots.add(source.slot);
  };
  for (const ancestor of chain.slice(0, -1)) markSuppliedFold(ancestor.source);
  const writtenPaths: string[] = [];
  /** Register the canonical pointer only when the installer writes its source. */
  const recordSourceWrite = (address: FieldPath): void => {
    writtenPaths.push(joinPointer(address.map(String)));
  };
  ensureWriteAncestors(step.sources, chain, readWorking, recordSourceWrite);
  installRawSource(
    {
      sources: step.sources,
      baseline: step.baseline,
      mode: write.mode,
      resetsScope: forceLoad,
      markSuppliedFold,
      recordSourceWrite,
      wasSuppliedInStep: ({ path }) =>
        step.applied.some(({ suppliedPaths }) =>
          suppliedPaths.some(
            (earlier) =>
              earlier.length === path.length && isWithinPath(earlier, path),
          ),
        ),
    },
    template,
    markItemInput(chain.at(-2)?.layouts, source),
    proposed,
    chain.at(-2)?.template,
    target.layouts,
  );
  step.applied.push({
    write,
    path,
    value: working,
    suppliedPaths: collectSuppliedPaths(path, proposed),
    writtenPaths,
    recursiveInputRefusal: bounded?.refusedPath,
    invalidatesDescendants:
      write.mode === 'replace' &&
      !equalWorkingValue(readPathValue(step.baseline.output, path), working),
    inheritedCounts: lineage,
  });
  return true;
}
