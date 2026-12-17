import type { Form, ReportSource } from '../../../../structures/state/types/form';

/**
 * Schedule a report source when it records an entry.
 * @param form - The form whose current operation will drain the source.
 * @param source - The source of the new entry.
 */
export function markReportSource(form: Form, source: ReportSource): void {
  (form.reportSources ??= new Set()).add(source);
}
