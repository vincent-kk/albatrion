import { FormErrorCode, SchemaFormError } from '@/schema-form/errors';

import type { InstanceId } from '../../../types/address';
import type {
  ApplyFiringWrites,
  InjectFiring,
  InjectReturns,
  RunReaction,
} from '../../../types/reactions';
import type { FieldReading } from '../../../types/solvedState';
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
  firing: readonly InjectFiring[],
  fields: ReadonlyMap<InstanceId, FieldReading>,
  run?: RunReaction,
  apply?: ApplyFiringWrites,
): InjectReturns {
  const writes: InjectReturns['writes'][number][] = [];
  const evaluations: InjectReturns['evaluations'][number][] = [];
  const invoked = firing.map((attachment) => {
    const field = fields.get(attachment.rule.instance);
    if (!field)
      throw new Error(
        `Missing handler occurrence at ${attachment.context.dataPath}`,
      );
    const invoke = () => invokeInject(attachment, field);
    return {
      attachment,
      occurrence: field.path,
      ...(run
        ? run(invoke, attachment.rule)
        : { result: invoke(), refusedPath: undefined }),
    };
  });
  for (const { attachment, occurrence, result, refusedPath } of invoked) {
    const { rule, context } = attachment;
    if (refusedPath !== undefined) {
      evaluations.push(result.evaluation);
      continue;
    }
    const missing =
      (result.writes.length > 0
        ? apply?.(result.writes, rule, result.refusal)
        : undefined) ?? result.refusal;
    const { preorder: id, order } = attachment;
    if (missing instanceof SchemaFormError) {
      const { path, expected, received } = missing.details;
      writes.push(...result.writes);
      evaluations.push({
        ...result.evaluation,
        reportingDeclaration: { id, order },
        occurrence,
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
        reportingDeclaration: { id, order },
        occurrence,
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
  };
}
