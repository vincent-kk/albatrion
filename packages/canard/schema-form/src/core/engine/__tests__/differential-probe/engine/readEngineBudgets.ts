import { isArray } from '@winglet/common-utils/filter';

import { FormErrorCode } from '@/schema-form/errors';
import type { FormErrorRecord } from '@/schema-form/errors';

import { isRecord } from '../../step-reference/isRecord';

/**
 * Read every public budget report with its ordered participants and causal origins.
 * @param reports - Public records, in synchronous delivery order.
 * @returns Budget phases and full authored participant coordinates.
 */
export function readEngineBudgets(reports: readonly FormErrorRecord[]) {
  return reports
    .filter(({ code }) => code === FormErrorCode.BudgetExceeded)
    .map(({ details }) => {
      const { phase, declarations } = details ?? {};
      if (typeof phase !== 'string' || !isArray(declarations))
        throw new Error('Malformed engine budget report');
      return {
        phase,
        members: declarations.map((member: unknown) => {
          if (!isRecord(member) || typeof member.schemaPath !== 'string')
            throw new Error('Missing engine budget declaration address');
          const { path, schemaPath, origin } = member;
          return { path, schemaPath, ...(origin !== undefined && { origin }) };
        }),
      };
    });
}
