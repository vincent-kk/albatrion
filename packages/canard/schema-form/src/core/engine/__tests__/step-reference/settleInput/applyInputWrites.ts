import { cloneLite } from '@winglet/common-utils/object';

import { atOrBelow } from '../atOrBelow';
import type { CompiledTemplate } from '../compileSchema/compiledTemplate';
import { copySources } from '../copySources';
import { fieldAtPath } from '../fieldAtPath';
import type { initialSources } from '../initialSources';
import type { ReactionWrite } from '../inject';
import { isArrayTemplate } from '../isArrayTemplate';
import { isEqualWrite } from '../isEqualWrite';
import { keptSource } from '../keptSource';
import { listFields } from '../listFields';
import { mergeTargets } from '../mergeTargets';
import { mergeValue } from '../mergeValue';
import { pointer } from '../pointer';
import { same } from '../same';
import { templateAtPath } from '../templateAtPath';
import type { Reading, Slot, Value, Write } from '../types';
import { workingOutput } from '../workingOutput';
import { writeSource } from '../writeSource';
import type { SettlementWork } from './SettlementWork';
import { CYCLIC_WRITE_INPUT, copyWriteInput } from './copyWriteInput';
import { expandVirtualWrite } from './expandVirtualWrite';
import { readWorkingMisfit } from './readWorkingMisfit';

/** Fixed write resources for a single settlement. */
interface Input {
  /** Form schema used for storage and value comparison. */
  template: CompiledTemplate;
  /** Settlement-owned mutable source tree. */
  sources: Slot;
  /** Working liveness before the first solve. */
  start: Map<string, Reading>;
  /** Displayed readings of a failed solve, if still being recovered. */
  failedReadings?: Map<string, Reading>;
  /** Load protection for addressed writes in the scope. */
  loadInitial?: ReturnType<typeof initialSources>;
  /** Allocates newly created field occurrences. */
  allocate: () => number;
}

/**
 * Apply eligible writes in order, refreshing the comparison view between them.
 * @param work - Mutable fields, whole writes, and lineage of this settlement.
 * @param input - Resources fixed throughout the settlement.
 * @param writes - Caller/default input or ordered handler emissions.
 * @param origin - Source and load policy for this layer.
 * @param appliedAtLoad - Collect effective writes after load protection and equality checks.
 * @returns Whether the layer opened another Solve.
 */
export function applyInputWrites(
  work: SettlementWork,
  input: Input,
  writes: readonly (Write | ReactionWrite)[],
  origin: 'caller' | 'load' | 'default' | 'inject' | 'reset',
  appliedAtLoad?: ReactionWrite[],
): boolean {
  const { template, sources, start, failedReadings, loadInitial, allocate } =
    input;
  if (writes.length === 0) return false;
  const before = work.current?.projection.readings ?? start;
  const presented = work.current ? before : (failedReadings ?? before);
  const working = workingOutput(template, presented.get('')?.output);
  const initial = loadInitial?.forReadings(before);
  const layer =
    origin === 'inject'
      ? new Map(
          listFields(template, copySources(sources)).map((field) => [
            field.slot.id,
            field.slot,
          ]),
        )
      : undefined;
  let changed = false;
  const replacements: string[] = [];
  work.lineage = new Map();
  for (const write of writes.flatMap((entry) =>
    expandVirtualWrite(template, entry, before),
  )) {
    const path = pointer('', write.path);
    const output = working.read(path);
    const targetTemplate = templateAtPath(template, path, before);
    const input = copyWriteInput(write.value, targetTemplate);
    if (input === CYCLIC_WRITE_INPUT) continue;
    const value =
      origin === 'inject' && initial ? initial.fill(path, input) : input;
    if (origin === 'inject' && value === undefined) continue;
    const isMerge = 'merge' in write && write.merge === true;
    const next = isMerge ? mergeValue(output, value, targetTemplate) : value;
    if (
      origin !== 'reset' &&
      isEqualWrite(
        output,
        next,
        readWorkingMisfit(work.fields, path, presented.get(path)),
      )
    ) {
      const unapplied =
        !work.current && failedReadings
          ? fieldAtPath(work.fields, path, failedReadings.get(path))
          : undefined;
      if (!unapplied) continue;
      const raw = keptSource(unapplied.slot, true);
      if (same(raw, isMerge ? mergeValue(raw, value, targetTemplate) : value))
        continue;
    }
    const mergesChildren = isMerge && before.get(path)?.strategy !== 'terminal';
    const targets = mergesChildren
      ? mergeTargets(path, value, targetTemplate)
      : [path];
    const patch = mergesChildren ? workingOutput(template, value) : undefined;
    for (const target of targets) {
      const field = fieldAtPath(work.fields, target, before.get(target));
      const replacement = patch ? patch.read(target.slice(path.length)) : next;
      if (
        origin !== 'load' &&
        (origin === 'reset' ||
          !same(presented.get(target)?.output, replacement)) &&
        (!field ||
          field.template.properties.size > 0 ||
          isArrayTemplate(field.template))
      )
        work.whole.add(target);
    }
    const inherited =
      'lineage' in write ? write.lineage : new Map<number, number>();
    for (const [rule, count] of inherited)
      work.lineage.set(rule, Math.max(work.lineage.get(rule) ?? 0, count));
    writeSource(
      sources,
      template,
      { path, value: cloneLite(value) },
      {
        before,
        allocate,
        layer,
        defaultMode:
          origin === 'default'
            ? initial?.covers(path)
              ? 'initial'
              : 'fill'
            : undefined,
        isMerge,
        lineage: inherited,
        supplied: work.supplied,
      },
    );
    if (appliedAtLoad && 'lineage' in write)
      appliedAtLoad.push({ ...write, value });
    changed = true;
    work.fields = listFields(template, sources);
    working.write(path, next);
    replacements.push(...targets);
  }
  if (changed && template.hasTerminals) {
    const wholeInputs = new WeakMap<Slot, Value>();
    for (const { path, slot } of work.fields)
      if (
        work.supplied.get(slot) === 'whole' &&
        replacements.some((target) => atOrBelow(target, path))
      )
        wholeInputs.set(slot, working.read(path));
    work.replacements = wholeInputs;
  }
  return changed;
}
