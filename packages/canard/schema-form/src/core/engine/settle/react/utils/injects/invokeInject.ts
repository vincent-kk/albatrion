import { EMPTY_ARRAY } from '@winglet/common-utils/constant';
import { cloneLite } from '@winglet/common-utils/object';

import { FormErrorCode, SchemaFormError } from '@/schema-form/errors';

import type { InjectReturns } from '../../../types/reactions';
import type { DeclarationEvaluation } from '../../../types/settlementFailure';
import type {
  FieldReading,
  InjectAttachment,
} from '../../../types/solvedState';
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
 * @param reading - Published value and address of the attached field.
 * @returns All entries from this call or one failure outcome and no entries.
 */
export function invokeInject(
  attachment: InjectAttachment,
  reading: FieldReading | undefined,
): InjectEvaluation {
  const { context, handler, rule } = attachment;
  const { instance, declaration, schemaPath } = rule;
  const evaluation = { instance, declaration };
  try {
    const returned = handler(
      cloneLite(reading?.output),
      isolateHandlerContext(context),
    );
    return {
      writes: normalizeInjectWrites(
        returned,
        reading?.path ?? EMPTY_ARRAY,
        rule,
      ),
      evaluation,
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
