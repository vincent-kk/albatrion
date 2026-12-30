import { listGates } from '../../../../../structures/blueprint';
import { isPlainObject } from '@winglet/common-utils/filter';

import { readFieldNodeGuard } from '@/schema-form/core/engine/processes/validate';
import { GATE_KIND_IF } from '@/schema-form/core/constants/gateKind';
import {
  GUARD_CONDITION_KEY,
} from '@/schema-form/core/engine/processes/calculate/structures/contract/constants/conditions';

import type { Blueprint, BlueprintGate } from '../../../../../structures/blueprint';
import type { MountServices } from '../../../structures/contract/types/graphInput';

/**
 * Bind the product's guard compiler to one authored blueprint and validator.
 * @param blueprint - Analysis whose authored if locations the guards address
 * @param validator - Validator selected by the mounting tree, when present
 * @returns A predicate that accepts the prepared host view and returns a decision when available
 * @throws A compiler or invocation failure, so the caller can report it and select neither branch
 */
export function buildGuard(
  blueprint: Blueprint,
  validator?: unknown,
): NonNullable<MountServices['guard']> {
  const runtime = { blueprint, validator };
  const conditions = new Map<string, BlueprintGate>();
  let indexedFragments = 0;

  return (gate, value) => {
    if (!(GUARD_CONDITION_KEY in gate.condition)) return undefined;
    // Recursive templates append fragments as their child layouts are reached.
    const fragments = blueprint.fragments;
    for (; indexedFragments < fragments.length; indexedFragments++)
      for (const authored of listGates(fragments[indexedFragments].gates))
        if (authored.kind === GATE_KIND_IF) conditions.set(authored.schemaPath, authored);
    const authored = conditions.get(gate.schemaPath);
    if (!authored) return undefined;
    if (typeof authored.condition !== 'boolean' && !isPlainObject(authored.condition))
      return undefined;

    const result: unknown = readFieldNodeGuard(runtime, authored)?.(value);
    if (result !== undefined && typeof result !== 'boolean')
      throw new TypeError(`Guard at ${gate.schemaPath} did not return a boolean`);
    return result;
  };
}
