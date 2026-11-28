import { hasOwnProperty } from '@winglet/common-utils/lib';

import type { Optional } from '@aileron/declare';

import type { BlueprintGate } from '../../../blueprint';
import type { FieldNodeRecord } from '../../../record';
import type { GateHostView } from '../../types/gateHostView';
import type { GatePredicate } from '../../types/gatePredicate';
import type { SettlementContext } from '../../types/settlement';
import { readProjectedValue } from './readProjectedValue';

/**
 * Read the current value of one predicate input; the one definition of what a gate reads,
 * shared by its evaluation and by the check whether its decision is still current.
 * @param site - Input declared by the occurrence's predicate
 * @param gate - Condition whose kind decides how a value input is read
 * @param hostPath - Occurrence-bound host pointer
 * @param view - Current host view; undefined for an `active` gate, which reads no view
 * @param context - Current settlement whose projected tree is read
 * @returns The value the predicate receives for this input now
 */
export const readGateInput = <Self extends FieldNodeRecord<Self>>(
  site: GatePredicate['inputs'][number],
  gate: BlueprintGate,
  hostPath: string,
  view: Optional<GateHostView>,
  context: SettlementContext<Self>,
): unknown => {
  if (site.kind === 'context') return context.root.runtime.context;
  if (site.kind === 'extra') return view?.extra;
  const host = view?.value;
  if (site.kind === 'property')
    return site.name === undefined ? undefined : host?.[site.name];
  if (site.kind === 'presence')
    return (
      host !== undefined &&
      site.name !== undefined &&
      hasOwnProperty(host, site.name)
    );
  if (
    gate.kind === 'if' ||
    (gate.kind === 'discriminator' && site.path === hostPath)
  )
    return view?.projectedValue;
  if (gate.kind === 'discriminator') {
    const name = gate.condition.propertyName;
    return host !== undefined && hasOwnProperty(host, name)
      ? host[name]
      : undefined;
  }
  return readProjectedValue(context, site.path);
};
