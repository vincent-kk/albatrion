// Parity evidence imports the engine's settlement if-read helper to compare static dependencies without running settlement.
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
  DeclarationObservation,
  GateObservation,
  OccurrenceDeclarations,
} from './declarationObservation';
import {
  type BlueprintControlGroup,
  readBlueprintControlGroups,
} from './readBlueprintControlGroups';
import { readControlSettings } from './readControlSettings';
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
   * @param groups - Child-directed groups addressing this occurrence.
   */
  function visit(
    candidates: NodeDeclarations[],
    target: string,
    groups: BlueprintControlGroup[] = [],
  ): void {
    const current = candidates
      .flatMap(({ declarations }) => [...declarations])
      .sort(
        (a, b) => comparePosition([...a.order], [...b.order]) || a.id - b.id,
      );
    observations.set(
      target,
      [
        ...current.map((entry) => ({
          order: entry.order,
          collectionOrder: entry.id,
          observation: {
            source: entry.schemaPath,
            kind: entry.role + (entry.context === 'declaration' ? ':hint' : ''),
            settings: readShapeSettings(
              isRecord(entry.schema) ? entry.schema : {},
              target,
              entry.scope === 'fragment',
              () =>
                expressionReads(
                  append(append(entry.schemaPath, 'controls'), 'derived'),
                  target,
                ),
            ),
            gates: entry.gates.map((gate) =>
              observeGate(gate, target, entry.path),
            ),
          },
        })),
        ...groups.map((group) => ({
          order: group.owner.order,
          collectionOrder: group.owner.id,
          observation: observeGroup(group, target),
        })),
      ]
        .sort(
          (a, b) =>
            comparePosition([...a.order], [...b.order]) ||
            a.collectionOrder - b.collectionOrder,
        )
        .map(({ observation }) => observation),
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
        if (entry.node.kind === 'virtual') continue;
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
    const childGroups = current.flatMap(readBlueprintControlGroups);
    for (const [name, entries] of next)
      visit(
        entries,
        append(target, name),
        childGroups.filter(({ targetName }) => targetName === name),
      );
    for (const { node } of novel) ancestors.delete(node);
    for (const key of opened) references.delete(key);
  }

  /**
   * Observe a child-directed contribution and its owner-relative controls.
   * @param group - Group reconstructed from its authored blueprint declaration.
   * @param target - Child occurrence receiving the contribution.
   * @returns Settings and conjunction at the child position.
   */
  function observeGroup(
    group: BlueprintControlGroup,
    target: string,
  ): DeclarationObservation {
    const { owner, source, controls } = group;
    const host = ancestorAddress(target, 1);
    const gates = owner.gates.map((gate) =>
      observeGate(gate, host, owner.path),
    );
    if (controls.active !== undefined)
      gates.push({
        kind: 'active ' + append(source, 'active'),
        negated: false,
        reads: expressionReads(append(source, 'active'), host),
      });
    return {
      source,
      kind: 'group',
      settings: readControlSettings(controls, target, () =>
        expressionReads(append(source, 'derived'), host),
      ),
      gates,
    };
  }

  /**
   * Bind the blueprint expression's ordered reads at the owning occurrence.
   * @param source - Schema position of the expression.
   * @param host - Rebound data address of the owning scope.
   * @returns Ordered dependency addresses.
   */
  function expressionReads(source: string, host: string): string[] {
    return (
      expressions
        .get(source)
        ?.dependencies.map((read) => readAddress(host, read)) ?? []
    );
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
