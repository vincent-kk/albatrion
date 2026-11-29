import { EMPTY_ARRAY } from '@winglet/common-utils/constant';
import { cloneLite } from '@winglet/common-utils/object';

import { FormErrorCode, SchemaFormError } from '@/schema-form/errors';

import type { ModelValue } from '../../../types/modelData';
import type { InjectReturns } from '../../../types/reactions';
import type { DeclarationEvaluation } from '../../../types/settlementFailure';
import type { InjectAttachment } from '../../../types/solvedState';
import { isolateHandlerContext } from './isolateHandlerContext';
import { normalizeInjectWrites } from './normalizeInjectWrites';

/** One fulfilled or rejected handler call and its ordered entries. */
interface InjectEvaluation {
  /** Defined returns detached from the handler and its arguments. */
  readonly writes: InjectReturns['writes'];
  /** Success, or a failure attributed to the same charged occurrence. */
  readonly evaluation: DeclarationEvaluation;
}

/**
 * Run one handler against private data and attribute an exception to its rule.
 * @param attachment - Charged declaration with context from the shared observation.
 * @param value - Published reading of the attached field, possibly absent.
 * @returns All entries from this call or one failure outcome and no entries.
 */
export function invokeInject(
  attachment: InjectAttachment,
  value: ModelValue,
): InjectEvaluation {
  const { context, handler, rule } = attachment;
  const { instance, declaration, schemaPath } = rule;
  const evaluation = { instance, declaration };
  try {
    const returned = handler(cloneLite(value), isolateHandlerContext(context));
    const normalized = normalizeInjectWrites(returned, context.dataPath, rule);
    if ('writes' in normalized)
      return { writes: normalized.writes, evaluation };
    const { rejectedAddress } = normalized;
    return {
      writes: EMPTY_ARRAY,
      evaluation: {
        ...evaluation,
        error: new SchemaFormError(
          FormErrorCode.InjectTargetMissing,
          `Injection target missing at ${schemaPath}`,
          {
            path: rejectedAddress,
            cause: rejectedAddress,
            sourcePath: context.dataPath,
            schemaPath,
          },
        ),
      },
    };
  } catch (cause) {
    return {
      writes: EMPTY_ARRAY,
      evaluation: {
        ...evaluation,
        error: new SchemaFormError(
          FormErrorCode.ExpressionThrew,
          `Derive expression failed at ${schemaPath}`,
          { path: context.dataPath, schemaPath, cause },
        ),
      },
    };
  }
}
