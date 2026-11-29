import { isArray } from '@winglet/common-utils/filter';

import { isRecord } from '../../step-reference/isRecord';
import type { Schema } from '../../step-reference/types';
import type { Difference, ProbeForm } from '../types';
import { schemaNodes } from './schemaNodes';

/**
 * Read the authored declarations and actions relevant to a discrepancy.
 * @param form - Shared engine and reference workload.
 * @param difference - One mismatched observation.
 * @returns Authored evidence the classification rules can query.
 */
export function inspectForm(form: ProbeForm, difference: Difference) {
  const nodes = schemaNodes(form.schema);
  const root = form.schema;
  const properties = isRecord(root.properties) ? root.properties : {};
  const declarations = (node: unknown) =>
    isRecord(node) && isRecord(node.controls) ? node.controls : {};
  const field = (name: string): Schema => {
    const node = properties[name];
    return isRecord(node) ? node : {};
  };
  const operation =
    difference.operation === 0
      ? { kind: 'load', value: form.data }
      : form.operations?.[difference.operation - 1];
  const history = form.operations?.slice(0, difference.operation) ?? [];
  const action = operation && 'kind' in operation ? operation.kind : undefined;
  const writePath =
    operation && 'path' in operation ? operation.path : undefined;
  const isLoad =
    action === 'load' ||
    action === 'form-reset' ||
    action === 'reset' ||
    action === 'reload-output';
  const load = isRecord(form.data) ? form.data : {};
  const fragments = isArray(root.allOf) ? root.allOf.filter(isRecord) : [];
  const onPath = (name: string) =>
    difference.path === name || difference.path.startsWith(name + '/');
  const listOptions = field('list').options;
  const trims = isRecord(listOptions) && listOptions.omitTrailingEmpty === true;
  const injects = (name: string, target: string) =>
    String(declarations(field(name)).injectTo).includes(target);
  return {
    root,
    properties,
    nodes,
    declarations,
    field,
    fragments,
    operation,
    history,
    action,
    writePath,
    isLoad,
    load,
    onPath,
    injects,
    trims,
    hasPublicHandler: form.bindEngine !== undefined,
  };
}
