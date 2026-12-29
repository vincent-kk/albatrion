import type { GateInput } from '../../../../../../../structures/contract/types/graphInput';

/** A condition list without order, spelled as a path of increasing condition numbers. */
interface GateNode {
  /** The conditions on the path are one of the sets. */
  isSet: boolean;
  readonly next: Map<number, GateNode>;
}

/** Sets of conditions that can be asked for a set inside another one. */
export interface GateSets {
  /** Add the conditions of one list. */
  readonly add: (gates: readonly GateInput[]) => void;
  /** Tell whether all conditions of some set are among these. */
  readonly hasWithin: (gates: readonly GateInput[]) => boolean;
}

/**
 * Create sets of conditions that share their beginnings, so that a question follows only conditions it holds itself instead
 * of going over all sets. Two conditions are one when they are stated at one address and hold on the same side.
 */
export function createGateSets(): GateSets {
  const numbers = new Map<string, number>();
  const root = createNode();
  const readNumber = (gate: GateInput) => numbers.get(nameGate(gate));
  const add = (gates: readonly GateInput[]) => {
    for (const gate of gates) {
      const name = nameGate(gate);
      if (!numbers.has(name)) numbers.set(name, numbers.size);
    }
    let node = root;
    for (const number of listNumbers(gates.map(readNumber))) {
      // A set inside this one answers every question that this one would.
      if (node.isSet) return;
      const next = node.next.get(number) ?? createNode();
      node.next.set(number, next);
      node = next;
    }
    node.isSet = true;
    node.next.clear();
  };
  const hasBelow = (node: GateNode, held: readonly number[], from: number): boolean => {
    if (node.isSet) return true;
    for (let at = from; at < held.length; at++) {
      const next = node.next.get(held[at]);
      if (next && hasBelow(next, held, at + 1)) return true;
    }
    return false;
  };
  return {
    add,
    hasWithin: (gates) => hasBelow(root, listNumbers(gates.map(readNumber)), 0),
  };
}

const createNode = (): GateNode => ({ isSet: false, next: new Map() });

/** Bring the numbers of a list into their order, each once; a condition without a number is in no set. */
const listNumbers = (numbers: readonly (number | undefined)[]): number[] =>
  [...new Set(numbers)]
    .filter((number) => number !== undefined)
    .sort((left, right) => left - right);

const nameGate = ({ schemaPath, negated }: GateInput): string =>
  (negated ? '!' : '@') + schemaPath;
