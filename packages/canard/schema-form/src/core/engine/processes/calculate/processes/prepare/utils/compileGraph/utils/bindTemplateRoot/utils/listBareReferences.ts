import type {
  ContributionInput,
  EdgeInput,
} from '../../../../../../../structures/contract/types/graphInput';

/**
 * List the declarations at the root of a template that only refer to another one. The target of such a reference is the same
 * declaration whichever of them leads to it. Where a reference on the way outwards has something written beside it, settings
 * have a precedence other than the order of the declarations, and the target stays with its reference. That is told for all
 * ways to a reference together, so that each way brings the same.
 * @param candidates - The edges of the root.
 * @returns The addresses of the references.
 */
export function listBareReferences(
  candidates: readonly EdgeInput[],
): ReadonlySet<string> {
  const bare = new Set<string>();
  const ranked = new Set<string>();
  for (const { contributions } of candidates)
    for (const { schemaPath, referencePriority, authored } of contributions) {
      if (!isBareReference(authored)) continue;
      bare.add(schemaPath);
      if (referencePriority) ranked.add(schemaPath);
    }
  for (const address of ranked) bare.delete(address);
  return bare;
}

/** Tell a schema that has nothing but a reference. */
const isBareReference = ({
  declaration: { schema },
}: ContributionInput['authored']): boolean =>
  typeof schema === 'object' &&
  schema.$ref !== undefined &&
  Object.keys(schema).length === 1;
