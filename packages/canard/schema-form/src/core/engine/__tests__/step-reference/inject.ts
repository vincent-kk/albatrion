import { FormErrorCode } from '@/schema-form/errors';

import { OutsideReferenceError } from './OutsideReferenceError';
import { admitChargeLayer } from './admitChargeLayer';
import { comparePosition } from './comparePosition';
import { handlerContext } from './handlerContext';
import { resolveInjectionAddress } from './inject/resolveInjectionAddress';
import { resolveInjectionTarget } from './inject/resolveInjectionTarget';
import { isRecord } from './isRecord';
import type { Projection } from './project';
import { readProjection } from './readProjection';
import { same } from './same';
import { copyWriteInput } from './settleInput/copyWriteInput';
import { hasTerminalAncestor } from './settleInput/hasTerminalAncestor';
import { invalidVirtualWrite } from './settleInput/invalidVirtualWrite';
import type { Emission } from './traceTypes';
import type {
  BudgetLedger,
  Call,
  DeclarationFailure,
  Field,
  FormContext,
  Handler,
  Lineage,
  Reading,
  Result,
  Value,
} from './types';

/** An ordered reaction write with its instance-creation ancestry. */
export interface ReactionWrite extends Emission {
  /** Trigger ancestry propagated to any new fields. */
  lineage: Lineage;
}

/** Inputs owned by one operation and observed by the injection layer. */
interface Context {
  /** Solved baseline when this layer last ran. */
  seen: Map<number, Reading>;
  /** Counts per field identity and declaration, including detached rules. */
  counts: BudgetLedger;
  /** Log shared over the entire operation. */
  calls: Call[];
  /** Explicit context shared during the solved layer. */
  context: FormContext;
  /** Public operation at which handler reports are delivered. */
  origin: 'load' | 'write';
  /** Report a callback exception or refused address without stopping other callbacks. */
  recordFailure?: (failure: DeclarationFailure) => void;
  /** Clear a previous report after this handler returns valid entries. */
  clearFailure?: (instance: number, schemaPath: string) => void;
  /** Optional schedule for the actual handler calls. */
  shuffle?: <T>(elements: readonly T[]) => T[];
}

/** Authored position of one declaration occurrence. */
interface AuthoredPosition {
  /** Runtime occurrence, including array position. */
  field: Field;
  /** Authored rule declaration. */
  handler: Handler;
}

/** One emission with its position in the merge after invocation. */
interface OrderedEmission extends AuthoredPosition {
  /** Position within this invocation's returned list. */
  index: number;
  /** Write and its creation lineage. */
  write: ReactionWrite;
}

/**
 * Invoke the injection layer against one solved observation.
 * @param fields - Runtime field layout at the end of the default layer.
 * @param projection - One solved snapshot for all rules.
 * @param context - Operation-owned event and budget bookkeeping.
 * @returns Ordered writes or every exhausted rule of this layer.
 */
export function inject(
  fields: Field[],
  projection: Projection,
  context: Context,
): { writes: ReactionWrite[]; error?: Result['error'] } {
  const root = fields[0];
  if (!root) return { writes: [] };
  const firing = fields.flatMap((field) => {
    const reading = projection.bySlot.get(field.slot.id);
    if (!reading?.isLive) return [];
    const previous = context.seen.get(field.slot.instance);
    const value = readProjection(projection, field.path);
    return (projection.selected.get(field.slot.id)?.handlers ?? []).flatMap(
      (handler) => {
        const isNewAttachment = !previous?.handlers?.includes(handler.order);
        if (!isNewAttachment && same(previous?.output, value)) return [];
        return [
          {
            field,
            handler,
            owner: field,
            declaration: handler.order,
            authoredPath: handler.schemaPath,
            value,
          },
        ];
      },
    );
  });
  const admission = admitChargeLayer(firing, context.counts);
  if (admission.members)
    return {
      writes: [],
      error: { kind: 'inject', members: admission.members },
    };

  const emissions: OrderedEmission[] = [];
  const invocation = context.shuffle
    ? context.shuffle(firing)
    : firing.sort(compareAuthored);
  invoke: for (const firing of invocation) {
    const { field, handler, value } = firing;
    const charge = admission.accepted.get(firing);
    if (!charge) throw new Error('Injection layer is missing its charge');
    const { lineage } = charge;
    context.calls.push({ ...charge.member, value: copyWriteInput(value) });
    let returned: Value;
    try {
      returned = handler.run(
        copyWriteInput(value),
        handlerContext(field, projection, context.context),
      );
    } catch (cause) {
      context.recordFailure?.({
        ...charge.member,
        kind: 'inject',
        schemaPath: handler.schemaPath,
        cause,
      });
      continue;
    }
    const emissionStart = emissions.length;
    let refused: DeclarationFailure | undefined;
    for (const [index, [address, input]] of entries(returned).entries()) {
      if (input === undefined) continue;
      const target = resolveInjectionAddress(field.path, address);
      if (target === null) continue;
      const template =
        target &&
        !hasTerminalAncestor(root.template, target.path, projection.readings) &&
        resolveInjectionTarget(root.template, target.path, projection.readings);
      if (!target || !template) {
        emissions.length = emissionStart;
        context.recordFailure?.({
          ...charge.member,
          kind: 'injectTarget',
          level: 'error',
          code: FormErrorCode.InjectTargetMissing,
          origin: context.origin,
          path: target?.targetPath ?? address,
          schemaPath: handler.schemaPath,
          cause: address,
          details: { sourcePath: field.path, cause: address },
        });
        continue invoke;
      }
      const error = invalidVirtualWrite(
        target.path,
        template.virtualMembers,
        input,
      );
      if (error) {
        refused = {
          ...charge.member,
          kind: 'injectVirtual',
          level: 'error',
          code: FormErrorCode.InvalidVirtualNodeValues,
          origin: context.origin,
          path: target.path,
          schemaPath: handler.schemaPath,
          cause: error,
        };
        continue;
      }
      emissions.push({
        field,
        handler,
        index,
        write: {
          path: target.path,
          value: input,
          lineage,
          source: field.path,
          declaration: handler.order,
        },
      });
    }
    if (refused) context.recordFailure?.(refused);
    else context.clearFailure?.(charge.member.instance, handler.schemaPath);
  }
  return {
    writes: emissions
      .sort((left, right) => compareAuthored(left, right) || left.index - right.index)
      .map(({ write }) => write),
  };
}

/**
 * Compare authored rule positions and their concrete array occurrences.
 * @param left - First occurrence.
 * @param right - Second occurrence.
 * @returns Their document and array ordering.
 */
function compareAuthored(
  left: AuthoredPosition,
  right: AuthoredPosition,
): number {
  return (
    left.handler.order - right.handler.order ||
    comparePosition(left.field.position, right.field.position)
  );
}

/**
 * Decode an ordered list or object returned by one handler.
 * @param value - Pure handler result.
 * @returns Pairs in the handler's own order.
 */
function entries(value: Value): [string, Value][] {
  if (value === null || value === undefined) return [];
  if (isRecord(value)) return Object.entries(value);
  if (!Array.isArray(value)) throw new OutsideReferenceError('inject');
  return value.map((pair) => {
    if (
      !Array.isArray(pair) ||
      pair.length !== 2 ||
      typeof pair[0] !== 'string'
    )
      throw new OutsideReferenceError('inject');
    return [pair[0], pair[1]];
  });
}
