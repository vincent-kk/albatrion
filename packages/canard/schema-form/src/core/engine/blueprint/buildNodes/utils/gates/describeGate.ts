import type { BlueprintGate } from '../../../types/node';

/**
 * Name the authored clause of a gate independently of the host it is bound to.
 * Two gates with one descriptor are the same clause at possibly different occurrences:
 * template keys keep one of them, and an edge maps a template gate to one of them.
 * @param gate - Any constructed gate
 * @returns Kind, authored location, negation and the ordered distinct owner locations
 */
export const describeGate = (gate: BlueprintGate): string => {
  const owners: string[] = [];
  const appliesWhen = gate.appliesWhen;
  if (appliesWhen)
    for (let owner = 0; owner < appliesWhen.length; owner++) {
      const path = appliesWhen[owner].schemaPath;
      if (owners.indexOf(path) === -1) owners.push(path);
    }
  return (
    gate.kind +
    ':' +
    gate.schemaPath +
    ':' +
    !!gate.isNegated +
    ':' +
    owners.join(',')
  );
};
