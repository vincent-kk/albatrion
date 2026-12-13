import { GATE } from '../../../../../constants/occurrenceKinds';
import type { CompileUnit } from '../../../../../types/compileUnit';
import type { GateCoordinate } from '../../../../../types/selection';
import type { GateInput } from '../../../../../../types/engineContract/formInput';
import { addOccurrence } from '../addOccurrence';
import { bindGuardSource } from './bindGuardSource';
import { bindConditionReads } from './bindConditionReads';
import { gateIdentity } from './gateIdentity';
import { evaluateCondition } from './evaluateCondition';
import { makeGateCoordinate } from './makeGateCoordinate';
import { resolveGateHost } from './resolveGateHost';

/** Bind the condition at its host, returning its owning graph and coordinate. */
export function bindGateOccurrence(unit: CompileUnit, field: number, definition: GateInput, context: number): [CompileUnit, number] | string {
  const located = resolveGateHost(unit, field, definition.host.climbSteps);
  if (!located) return 'dependency';
  const [owner, host] = located;
  const reads = bindConditionReads(owner, definition, host, context);
  if (typeof reads === 'string') return reads;
  const rawTarget = definition.perTarget && owner === unit && reads.includes(field) ? field : -1;
  const key = gateIdentity(definition, owner.g.slot[host], rawTarget);
  const registry = owner.boundGateIds ??= new Map();
  const held = registry.get(key);
  if (held !== undefined) return [owner, held];
  const prerequisites: GateCoordinate[] = [];
  for (const required of definition.prerequisites) {
    const bound = bindGateOccurrence(unit, field, required, context);
    if (typeof bound === 'string') return bound;
    prerequisites.push(makeGateCoordinate(owner, bound[0], bound[1], required.negated));
  }
  const at = addOccurrence(owner.g, GATE, owner.g.pointer[host], '', -1, 0);
  owner.g.owner[at] = host;
  owner.g.boundGates ??= new Map();
  const storedHost = bindGuardSource(owner, definition, host, rawTarget, reads, at);
  owner.g.boundGates.set(at, { input: definition, host, rawTarget, prerequisites, reads, storedHost });
  const declaration = describeGateDeclaration(definition);
  (owner.g.equationDeclarations ??= new Map()).set(at, () => declaration);
  owner.g.formula[at] = (view) => evaluateCondition(definition, reads.map((read) => view[read]));
  owner.g.reads[at] = [...new Set([...reads.filter((read) => read !== -1), ...prerequisites.map(({ occurrence }) => occurrence)])];
  owner.holders.push(reads, owner.g.reads[at]);
  registry.set(key, at);
  owner.g.rawReaders ??= new Map();
  if (rawTarget >= 0) {
    const readers = owner.g.rawReaders.get(owner.g.slot[rawTarget]) ?? [];
    readers.push(at);
    owner.g.rawReaders.set(owner.g.slot[rawTarget], readers);
  }
  return [owner, at];
}


/** The condition input retains the authored gate kind through its discriminant. */
function describeGateDeclaration({ schemaPath, condition }: GateInput) {
  const kind = 'guarded' in condition ? 'if' : 'property' in condition ? 'discriminator' : 'active';
  return { schemaPath, kind };
}
