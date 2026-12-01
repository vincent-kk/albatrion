import { FormErrorCode, SchemaFormError } from '@/schema-form/errors';

import type { InstanceId } from '../../../types/address';
import type {
  ApplyFiringWrites,
  InjectReturns,
  RunReaction,
} from '../../../types/reactions';
import type {
  FieldReading,
  InjectAttachment,
} from '../../../types/solvedState';
import { invokeInject } from './invokeInject';

/**
 * Invoke every already charged handler, then apply the returns in merge order.
 * @param firing - Ordered attached rules approved for this layer.
 * @param fields - Immutable field readings shared by the layer.
 * @param run - Optional mounted guard around an individual invocation.
 * @param apply - Capability that admits and installs a single firing's writes.
 * @returns Every normalized entry and one outcome per evaluation.
 * @throws What `apply` throws, after every handler of the layer was invoked.
 */
export function invokeInjectLayer(
  firing: readonly InjectAttachment[],
  fields: ReadonlyMap<InstanceId, FieldReading>,
  run?: RunReaction,
  apply?: ApplyFiringWrites,
): InjectReturns {
  const writes: InjectReturns['writes'][number][] = [];
  const evaluations: InjectReturns['evaluations'][number][] = [];
  const refusedWrites: NonNullable<InjectReturns['refusedWrites']>[number][] =
    [];
  const invoked = firing.map((attachment) => {
    const invoke = () =>
      invokeInject(attachment, fields.get(attachment.rule.instance)?.output);
    return {
      attachment,
      ...(run ? run(invoke) : { result: invoke(), refusedPath: undefined }),
    };
  });
  for (const { attachment, result, refusedPath } of invoked) {
    const { rule, context } = attachment;
    if (refusedPath !== undefined) {
      refusedWrites.push({ rule, path: refusedPath });
      evaluations.push(result.evaluation);
      continue;
    }
    const missing =
      (result.writes.length > 0
        ? apply?.(result.writes, rule, result.refusal)
        : undefined) ?? result.refusal;
    if (missing instanceof SchemaFormError) {
      const { path, expected, received } = missing.details;
      writes.push(...result.writes);
      evaluations.push({
        ...result.evaluation,
        error: new SchemaFormError(
          FormErrorCode.InvalidVirtualNodeValues,
          missing.message,
          {
            path,
            schemaPath: rule.schemaPath,
            sourcePath: context.dataPath,
            cause: received,
            expectedLength: expected,
            received,
          },
        ),
      });
      continue;
    }
    if (missing) {
      evaluations.push({
        ...result.evaluation,
        error: new SchemaFormError(
          FormErrorCode.InjectTargetMissing,
          `Injection target missing at ${rule.schemaPath}`,
          {
            path: missing.path,
            sourcePath: context.dataPath,
            schemaPath: rule.schemaPath,
            cause: missing.address,
          },
        ),
      });
      continue;
    }
    writes.push(...result.writes);
    evaluations.push(result.evaluation);
  }
  return {
    writes,
    evaluations,
    ...(refusedWrites.length > 0 && { refusedWrites }),
  };
}
