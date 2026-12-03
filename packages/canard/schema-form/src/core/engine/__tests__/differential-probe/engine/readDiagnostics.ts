import { isArray } from '@winglet/common-utils/filter';

import { FormErrorCode } from '@/schema-form/errors';
import type { FormErrorRecord } from '@/schema-form/errors';

import { isRecord } from '../../step-reference/isRecord';
import { normalizeBudgetMembers } from '../comparison/normalizeBudgetMembers';

/**
 * Identify failures and their addressed declarations from the engine's public records.
 * @param reports - Issues delivered during the current chain.
 * @param error - Synchronous throwable, if one escaped the binding.
 * @returns Ordered named failures with vocabulary normalized to the reference.
 */
export function readDiagnostics(
  reports: readonly FormErrorRecord[],
  error: unknown,
) {
  const issues = reports
    .filter(({ level }) => level === 'error')
    .map(({ code, path, schemaPath, details }) => ({
      kind:
        code === FormErrorCode.BudgetExceeded
          ? 'budget'
          : code === FormErrorCode.ExpressionThrew
            ? 'declaration'
            : code,
      members:
        code === FormErrorCode.BudgetExceeded &&
        isArray(details?.declarations) &&
        details.declarations.some(
          (member: unknown) =>
            isRecord(member) && typeof member.origin === 'number',
        )
          ? normalizeBudgetMembers(
              details.declarations.filter(isRecord).map((member) => ({
                path: typeof member.path === 'string' ? member.path : undefined,
                schemaPath:
                  typeof member.schemaPath === 'string'
                    ? member.schemaPath
                    : undefined,
                ...(typeof member.origin === 'number' && {
                  origin: member.origin,
                }),
              })),
            )
          : isArray(details?.members)
            ? details.members.map((member: unknown) =>
                isRecord(member)
                  ? { path: member.path, schemaPath: member.schemaPath }
                  : { path: member },
              )
            : [
                {
                  path: path ?? details?.sourcePath ?? details?.path,
                  schemaPath: schemaPath ?? details?.schemaPath,
                },
              ],
    }));
  if (issues.length || error === undefined) return issues;
  return [
    {
      kind:
        error instanceof Error
          ? error.name + ': ' + error.message
          : String(error),
      members: [],
    },
  ];
}
