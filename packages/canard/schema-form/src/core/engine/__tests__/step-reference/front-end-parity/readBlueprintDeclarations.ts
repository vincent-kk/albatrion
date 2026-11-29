import type { Blueprint } from '../../../blueprint/types/blueprint';
import type {
  BlueprintGate,
  BlueprintNode,
  PropertyDeclaration,
} from '../../../blueprint/types/node';
import { getItemEntries } from '../../../blueprint/utils/itemEntry/getItemEntries';
import { getIfGateReadNames } from '../../../settle/utils/gates/predicates/getIfGateReadNames';
import { append } from '../append';
import { comparePosition } from '../comparePosition';
import { isRecord } from '../isRecord';
import { readAddress } from '../readAddress';
import { ancestorAddress } from './ancestorAddress';
import type {
  GateObservation,
  OccurrenceDeclarations,
} from './declarationObservation';
import { readShapeSettings } from './readShapeSettings';
import { referenceShapeKey } from './referenceShapeKey';

/** Blueprint data for all candidate folds at an occurrence. */
interface NodeDeclarations {
  /** Template whose outgoing candidates are visible from this occurrence. */
  node: BlueprintNode;
  /** Host-owned bindings or the root template's own contributions. */
  declarations: readonly PropertyDeclaration[];
}

/**
 * Read the engine's compiled data without constructing any live nodes.
 * @param blueprint - Real analysis of the authored form.
 * @returns Ordered candidate declarations at every authored occurrence.
 */
export function readBlueprintDeclarations(
  blueprint: Blueprint,
): OccurrenceDeclarations {
  const expressions = new Map(
    blueprint.expressions.map((entry) => [entry.schemaPath, entry]),
  );
  const observations: OccurrenceDeclarations = new Map();
  const ancestors = new Set<BlueprintNode>();
  const references = new Set<string>();
  const root = blueprint.root;
  visit([{ node: root, declarations: root.declarations }], '');
  return observations;

  /**
   * Address all candidate data at one field or list edge.
   * @param candidates - Folds and their occurrence declarations.
   * @param target - Actual path under the currently visited host.
   */
  function visit(candidates: NodeDeclarations[], target: string): void {
    const current = candidates
      .flatMap(({ declarations }) => [...declarations])
      .sort(
        (a, b) => comparePosition([...a.order], [...b.order]) || a.id - b.id,
      );
    observations.set(
      target,
      current.map((entry) => ({
        source: entry.schemaPath,
        kind: entry.role + (entry.context === 'declaration' ? ':hint' : ''),
        settings: readShapeSettings(
          isRecord(entry.schema) ? entry.schema : {},
          target,
          entry.scope === 'fragment',
          (group) =>
            expressions
              .get(entry.schemaPath + group)
              ?.dependencies.map((read) => readAddress(target, read)) ?? [],
        ),
        gates: entry.gates.map((gate) => observeGate(gate, target, entry.path)),
      })),
    );
    const keys = current.flatMap((entry) => {
      if (entry.role !== 'declaration' || !isRecord(entry.schema)) return [];
      const key = referenceShapeKey(entry.schema);
      return key === undefined ? [] : [key];
    });
    if (keys.length && keys.every((key) => references.has(key))) return;
    const novel = candidates.filter(({ node }) => !ancestors.has(node));
    if (!novel.length) return;
    const opened = keys.filter((key) => !references.has(key));
    for (const key of opened) references.add(key);
    const next = new Map<string, NodeDeclarations[]>();
    for (const { node } of novel) {
      ancestors.add(node);
      for (const entry of node.childEntries) {
        const entries = next.get(entry.name) ?? [];
        entries.push(entry);
        next.set(entry.name, entries);
      }
      node.prefixItems?.forEach((_, index) => {
        const key = String(index);
        const entries = next.get(key) ?? [];
        entries.push(...getItemEntries(node, index));
        next.set(key, entries);
      });
      if (node.item) {
        const entries = next.get('*') ?? [];
        entries.push(...getItemEntries(node, node.prefixItems?.length ?? 0));
        next.set('*', entries);
      }
    }
    for (const [name, entries] of next) visit(entries, append(target, name));
    for (const { node } of novel) ancestors.delete(node);
    for (const key of opened) references.delete(key);
  }

  /**
   * Read an engine condition as authored, including its compiled dependency list.
   * @param gate - Blueprint condition descriptor.
   * @param target - Rebound address of the candidate field.
   * @param origin - Blueprint's own first target address before rebinding.
   * @returns Comparable guard record.
   */
  function observeGate(
    gate: BlueprintGate,
    target: string,
    origin: string,
  ): GateObservation {
    const climb = origin.split('/').length - gate.hostPath.split('/').length;
    const host = ancestorAddress(target, climb);
    const reads =
      gate.kind === 'if'
        ? (getIfGateReadNames(gate.condition, blueprint)?.map((name) =>
            append('.', name),
          ) ?? ['.'])
        : gate.kind === 'discriminator'
          ? [append('.', gate.condition.propertyName)]
          : (expressions.get(gate.schemaPath)?.dependencies ?? []);
    return {
      kind: gate.kind + ' ' + gate.schemaPath,
      negated: gate.isNegated ?? false,
      reads: reads.map((path) => readAddress(host, path)),
      ...(gate.appliesWhen?.length
        ? {
            appliesWhen: gate.appliesWhen.map((clause) =>
              observeGate(clause, target, origin),
            ),
          }
        : {}),
    };
  }
}
