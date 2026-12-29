import type { EdgeInput } from '../../../../../../structures/contract/types/graphInput';
import { readBindingDeclaration } from '../readBindingDeclaration';
import { describeSupply } from './describeSupply';

/**
 * Identify a binding by what decides its layout, so that every way which lays it out alike finds the same one.
 * @param edge - The binding.
 * @returns A key without the number of ways that bring a declaration.
 */
export const readScanKey = (edge: EdgeInput): string =>
  JSON.stringify([
    edge.kind,
    readBindingDeclaration(edge),
    ...new Set(edge.contributions.map(describeSupply)),
  ]);
