/**
 * Normalize authored fixtures to the reference snapshot's types and annotations.
 * @param file - Source fixture basename.
 * @param source - Authored TypeScript fixture contents.
 * @returns Source text suitable for the reference-owned fixture snapshot.
 */
export function normalizeRequirementSource(
  file: string,
  source: string,
): string {
  switch (file) {
    case 'defaultsAfterWholeWrites.ts':
      return noteLoadDefinition(source, 'order attack M2');
    case 'eventRuleChains.ts':
      return noteLoadDefinition(source, 'model audit F2').replace(
        'const STAGES = [1, 2, 3, 4, 5, 6] as const;',
        'const STAGES: readonly number[] = [1, 2, 3, 4, 5, 6];',
      );
    case 'parentChildDefaults.ts':
      return (
        "import type { AuthoredSchema } from '../../../../types/jsonSchema';\n" +
        source
          .replace('} as const;', '} satisfies AuthoredSchema;')
          .replace(
            "The scene with an ancestor default `{a:'P', b:'Q'}` over a child default is the `M3` line of\n * the default choices family.",
            "The default choices family covers an ancestor default `{a:'P', b:'Q'}` over a child default.",
          )
      );
    default:
      return source;
  }
}

/**
 * Annotate a requirement whose readings differ under the reference load rules.
 * @param source - Snapshot copy of the authored sheet.
 * @param requirement - Exact label to annotate.
 * @returns Source with a comment beside that requirement.
 */
function noteLoadDefinition(source: string, requirement: string): string {
  const line = "    line: '" + requirement + "',";
  return source.replace(
    line,
    '    // requirement changed by the load definition\n' + line,
  );
}
