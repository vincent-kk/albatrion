import { append } from '../append';
import { comparePosition } from '../comparePosition';
import { compileExpression } from '../compileExpression';
import type {
  CompiledTemplate,
  ScopedCondition,
} from '../compileSchema/compiledTemplate';
import { isRecord } from '../isRecord';
import { readAddress } from '../readAddress';
import { ancestorAddress } from './ancestorAddress';
import type {
  GateObservation,
  OccurrenceDeclarations,
} from './declarationObservation';
import { readControlSettings } from './readControlSettings';
import { readShapeSettings } from './readShapeSettings';
import { referenceShapeKey } from './referenceShapeKey';

/**
 * Inspect the independent compiler's authored declarations at each template occurrence.
 * @param root - Compiled reference graph with original contributions.
 * @returns Sorted declaration observations at each named, fixed or wildcard address.
 */
export function readReferenceDeclarations(
  root: CompiledTemplate,
): OccurrenceDeclarations {
  const observations: OccurrenceDeclarations = new Map();
  const ancestors = new Map<CompiledTemplate, number>();
  const references = new Set<string>();
  visit(root, '', 0);
  return observations;

  /**
   * Address declarations and terminate back-edge walks after one occurrence reading.
   * @param template - Current template in the authored graph.
   * @param target - Rebound data address.
   * @param depth - Actual occurrence depth.
   */
  function visit(
    template: CompiledTemplate,
    target: string,
    depth: number,
  ): void {
    const boundDepth = ancestors.get(template) ?? depth;
    observations.set(
      target,
      template.declarations
        .slice()
        .sort((left, right) => comparePosition(left.rank, right.rank))
        .map((entry) => ({
          source: entry.schemaPath,
          kind: entry.controlGroup
            ? 'group'
            : (entry.fragment || entry.reference ? 'overlay' : 'declaration') +
              (entry.declarationOnly ? ':hint' : ''),
          settings: entry.controlGroup
            ? readControlSettings(
                isRecord(entry.schema.controls) ? entry.schema.controls : {},
                target,
                () =>
                  derivedReads(
                    entry.schema.controls,
                    ancestorAddress(target, 1),
                  ),
              )
            : readShapeSettings(
                entry.schema,
                target,
                entry.fragment === true,
                () => derivedReads(entry.schema.controls, target),
              ),
          gates: entry.conditions.map((condition) =>
            observeGate(condition, target, boundDepth),
          ),
        })),
    );
    const keys = template.declarations.flatMap(
      ({ schema, controlGroup, fragment, reference }) => {
        if (controlGroup || fragment || reference) return [];
        const key = referenceShapeKey(schema);
        return key === undefined ? [] : [key];
      },
    );
    if (
      ancestors.has(template) ||
      (keys.length && keys.every((key) => references.has(key)))
    )
      return;
    const opened = keys.filter((key) => !references.has(key));
    for (const key of opened) references.add(key);
    ancestors.set(template, depth);
    for (const [name, child] of template.properties)
      if (!child.virtualMembers) visit(child, append(target, name), depth + 1);
    template.prefixItems?.forEach((child, index) =>
      visit(child, append(target, String(index)), depth + 1),
    );
    if (template.items) visit(template.items, append(target, '*'), depth + 1);
    ancestors.delete(template);
    for (const key of opened) references.delete(key);
  }
}

/**
 * Resolve the reference compiler's formula reads in the controlling scope.
 * @param controls - Potential owner of a formula.
 * @param host - Occurrence from which relative dependency paths start.
 * @returns Reads in the expression compiler's registration order.
 */
function derivedReads(controls: unknown, host: string): string[] {
  if (!isRecord(controls) || typeof controls.derived !== 'string') return [];
  return compileExpression(controls.derived, 'derived').paths.map((read) =>
    readAddress(host, read),
  );
}

/**
 * Rebind one preserved condition through the reference graph's depth.
 * @param condition - Clause from the independent schema compiler.
 * @param target - Field receiving the declaration.
 * @param depth - Authored depth of its template.
 * @returns Condition kind, source and ordered occurrence reads.
 */
function observeGate(
  condition: ScopedCondition,
  target: string,
  depth: number,
): GateObservation {
  const host = ancestorAddress(target, depth - condition.depth);
  return {
    kind: condition.kind + ' ' + condition.schemaPath,
    negated: condition.isNegated ?? false,
    reads: condition.expression.paths.map((read) => readAddress(host, read)),
    ...(condition.appliesWhen?.length
      ? {
          appliesWhen: condition.appliesWhen.map((clause) =>
            observeGate(clause, target, depth),
          ),
        }
      : {}),
  };
}
