import { CONTROL_KEY } from '@/schema-form/core/engine/foundations/constants/controlKey';
import {
  DECLARATION_CONTEXT_DECLARATION,
  DECLARATION_SCOPE_FRAGMENT,
} from '@/schema-form/core/engine/foundations/constants/declaration';
import { EDGE_KIND_PROPERTY } from '@/schema-form/core/engine/foundations/constants/edgeKind';
import { SCHEMA_KEYWORD_PROPERTIES } from '@/schema-form/core/engine/foundations/constants/schemaKeywords';
import { appendSegment, rebasePointer } from '@/schema-form/helpers/jsonPointer';

import { REFERENCE_SETTING_PRIORITY } from '../../../../../../foundations/utils/selection/referenceSettingPriority';
import type {
  AnalysisContext,
  SchemaInput,
} from '../../../../types/analysis';
import type {
  BlueprintGate,
  BlueprintSchema,
  PropertyDeclaration,
} from '../../../../../../structures/blueprint';
import { descendGateHosts } from '../../../../utils/children/descendGateHosts';
import { appendGate } from '../../gates/appendGate';
import { assertAddressableName } from '../assertAddressableName';
import { inheritReferencePriority } from './inheritReferencePriority';

/** A `controls.fields` entry of some declaration with the gate its `active` control makes. */
interface FieldControl {
  /** The authored entry; `targets` names the children it addresses. */
  readonly entry: { readonly targets: readonly string[] };
  /** The entry's active gate relative to the owner, when it has one. */
  readonly gate: BlueprintGate | undefined;
}

/**
 * Add what one declaration states about the owner's properties to the inputs collected per name.
 * @param context - Root-local graph and declaration state, for diagnostics.
 * @param ownerPath - Data address of the owner.
 * @param declaration - The owner's declaration.
 * @param authored - The declaration's `properties` object.
 * @param base - What every child of the declaration inherits from it.
 * @param fieldControls - Field controls of every declaration of the owner; their gates join the property's.
 * @param properties - Inputs by property name, in first-seen order; this call appends to it.
 * @throws When a property name cannot be an address.
 */
export function collectPropertyInputs(
  context: AnalysisContext,
  ownerPath: string,
  declaration: PropertyDeclaration,
  authored: Readonly<Record<string, BlueprintSchema>>,
  base: Pick<
    SchemaInput,
    'context' | 'gates' | 'fragment' | 'role' | 'layoutPlace'
  >,
  fieldControls: readonly FieldControl[],
  properties: Map<string, { path: string; inputs: SchemaInput[] }>,
): void {
  const priority = declaration[REFERENCE_SETTING_PRIORITY];
  const propertyEntries = Object.entries(authored);
  for (
    let index = 0, count = propertyEntries.length;
    index < count;
    index++
  ) {
    const [name, child] = propertyEntries[index];

    assertAddressableName(context, declaration.schemaPath, name);
    const existing = properties.get(name);
    const path = existing?.path ?? appendSegment(ownerPath, name);
    const input: SchemaInput = {
      ...base,
      ...(declaration.scope === DECLARATION_SCOPE_FRAGMENT && {
        isDeclaredInFragment: true,
      }),
      schema: child,
      schemaPath: rebasePointer(
        path,
        ownerPath,
        appendSegment(declaration.schemaPath, SCHEMA_KEYWORD_PROPERTIES),
      ),
      order: [...declaration.order, 0, index],
      ...priority && inheritReferencePriority(priority),
    };
    const gates = [...input.gates];
    for (const { entry, gate } of fieldControls)
      if (gate !== undefined && entry.targets.includes(name))
        appendGate(gates, gate);
    input.gates = gates;
    const discriminatorIndex = input.gates.findIndex(
      (gate) =>
        gate.kind === CONTROL_KEY.discriminator &&
        gate.hostEdges.length === 0 &&
        gate.condition.propertyName === name,
    );
    const discriminator = input.gates[discriminatorIndex];
    if (
      discriminator?.kind === CONTROL_KEY.discriminator &&
      discriminator.condition.isKindUnreachable
    )
      continue;
    const entry = existing ?? { path, inputs: [] };
    if (!existing) properties.set(name, entry);
    entry.inputs.push({
      ...input,
      gates: descendGateHosts(input.gates, EDGE_KIND_PROPERTY),
    });
    if (discriminator?.kind === CONTROL_KEY.discriminator)
      entry.inputs.push({
        ...input,
        gates: descendGateHosts(
          input.gates.filter(
            // What an open branch asks stands behind the tag and holds for its children, whatever the tag is.
            ({ isAssumed }, at) => at < discriminatorIndex || isAssumed,
          ),
          EDGE_KIND_PROPERTY,
        ),
        context: DECLARATION_CONTEXT_DECLARATION,
        isAdmissionOnly: true,
        ...(!discriminator.condition.isTagStated && { isUnstatedTag: true }),
      });
  }
}
