import { descendGateHosts } from '../../../../blueprint';
import type {
  BlueprintGate,
  BlueprintGateEdge,
  PropertyDeclaration,
} from '../../../../blueprint';
import type { BoundDeclaration, GateFrame } from '../../types/boundDeclaration';

/**
 * Bind controls to a child while keeping their owner's authorship and rank.
 * @param owner - Property declaration carrying the targeted controls
 * @param target - Structural binding used to rebase inherited predicates
 * @param controlHost - Concrete pointer of the owner occurrence
 * @param schemaPath - Authored scope immediately before the controls keyword
 * @param controls - Validated child-addressed settings
 * @param binding - Target frame and edge leading back to the owning declaration
 * @param additionalGate - The field group's own active condition, when authored
 * @returns A facet-only contribution, ordered at its authored owner
 */
export const childControlContribution = (
  owner: PropertyDeclaration,
  target: PropertyDeclaration,
  controlHost: string,
  schemaPath: string,
  controls: Readonly<Record<string, unknown>>,
  binding: { frame: GateFrame; edge: BlueprintGateEdge },
  additionalGate?: BlueprintGate,
): BoundDeclaration => ({
  ...owner,
  name: target.name,
  path: target.path,
  schemaPath,
  schema: { controls },
  gates: descendGateHosts(
    additionalGate ? [...owner.gates, additionalGate] : owner.gates,
    binding.edge,
  ),
  role: 'overlay',
  context: 'conjunction',
  scope: 'node',
  controlHost,
  gateFrame: binding.frame,
});
