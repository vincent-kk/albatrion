import {
  OPERATION_REPORT_RECURSIVE_SHAPE,
} from '@/schema-form/core/engine/processes/calculate/structures/contract/constants/outcome';

import {
  REPORT_SOURCE_RECURSIVE,
} from '@/schema-form/core/engine/processes/calculate/structures/state/constants/reportSource';

import type { Form } from '../../../../structures/state/types/form';
import { formatReactionPath } from '../../../../structures/state/utils/address/formatReactionPath';
import { readTypedPath } from '../../../../structures/state/utils/address/readTypedPath';
import { markReportSource } from '../reports/markReportSource';
import { boundRecursiveInput } from './boundRecursiveInput';

/**
 * Retain the admitted portion and record one diagnostic for the supplying operation (MODEL 529).
 * @param form - The active operation, which receives its first truncation report.
 * @param id - The target whose declaration governs the written data.
 * @param value - Private supplied data.
 * @param origin - The source field and declaration of a reaction, when applicable.
 * @returns The admitted portion.
 */
export function boundSuppliedWrite(form: Form, id: number, value: unknown, origin?: { sourcePath: string; schemaPath: string }): unknown {
  const part = boundRecursiveInput(form.template[id], form.local[id], form.depth[id], value);
  if (part.refused !== undefined && !form.recursiveInputRefusal) {
    form.recursiveInputRefusal = { kind: OPERATION_REPORT_RECURSIVE_SHAPE, path: formatReactionPath([...readTypedPath(form, id), ...part.refused]), ...origin };
    markReportSource(form, REPORT_SOURCE_RECURSIVE);
  }
  return part.value;
}
