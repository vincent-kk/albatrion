import type { FieldReading } from '../../../../types/solvedState';

/**
 * Where a rebuilt borrowed reading takes each property (rule R, design section 4). Every property of FieldReading has
 * a place here: one without a place makes `UnplacedReadingProperty` non-empty and assembleBorrowedReading's return
 * type unsatisfiable, so it fails to typecheck.
 */
const borrowedReadingProperties = {
  /** From the borrowed facts: the row, its native inputs and the selection. */
  facts: ['path', 'rank', 'types', 'effectiveSchema', 'selectedDeclarationIds', 'activeGatedBranches', 'settings', 'flags',
    'departure', 'strategy', 'canEditArray', 'arrayTemplate', 'isRequired', 'hasSplitLayout', 'isMisfit', 'hasTypeConflict',
    'hasChildLayout'],
  /** From this Solve's captures and root output. */
  captures: ['value', 'localOutput', 'output'],
  /** Built per view. */
  view: ['context'],
  /** Appended to the assembled reading by appendInjectionReader, from the prior reading's attachment recipes. */
  appended: ['injectDeclarations'],
  /** The occurrence's identity, carried from the prior reading: a change invalidates the row (proposition 4). */
  occurrence: ['instance', 'slot', 'parent', 'template', 'selectedTemplate', 'entry', 'isArrayBranch', 'typeConflictSchemaPath'],
  /**
   * Carried from the prior reading: a split layout's assembled value reads only the field's own source and its
   * descendants' sources, each immutable, and a new source object fails `previousRow.source === source`
   * (CheckpointRows.ts) and invalidates that row, which splits the borrowed segment holding it.
   */
  layout: ['layoutSource'],
  /** Carried from the prior reading through the facts under proposition 5; such a reading is never kept. */
  terminal: ['terminalSource'],
} as const satisfies Record<string, readonly (keyof FieldReading)[]>;

/** A FieldReading property with no place in borrowedReadingProperties; never, while the list is complete. */
type UnplacedReadingProperty = Exclude<
  keyof FieldReading, (typeof borrowedReadingProperties)[keyof typeof borrowedReadingProperties][number]
>;

/**
 * One source's share of a rebuilt borrowed reading: every property of its group, each written explicitly (undefined
 * where the native reading omits it), so a group cannot leave one out.
 */
type ReadingGroup<Group extends keyof typeof borrowedReadingProperties> = {
  readonly [Property in (typeof borrowedReadingProperties)[Group][number]]-?: FieldReading[Property];
};

/** The groups of a rebuilt borrowed reading the assembly places, each built from its own source only. */
export type BorrowedReadingGroups = {
  readonly [Group in Exclude<keyof typeof borrowedReadingProperties, 'appended'>]: ReadingGroup<Group>;
};

/** The reading the assembly returns: every property but the appended group's. */
type AssembledReading = Omit<FieldReading, (typeof borrowedReadingProperties)['appended'][number]>;

/** A property the assembled literal leaves out: never, while it places every one. */
type Unassembled<Reading> = Exclude<keyof AssembledReading, keyof Reading>;

/**
 * Assemble a rebuilt borrowed reading with every property present exactly as a native reading has it. Each property
 * exists only on its own group, so it can be taken from nowhere else, and the literal must place every one.
 * @param groups - Each group's properties, built from that group's source
 * @returns A fresh reading without the appended group, which appendInjectionReader adds
 */
export function assembleBorrowedReading(
  { facts, captures, view, occurrence, layout, terminal }: BorrowedReadingGroups,
): AssembledReading & ([UnplacedReadingProperty] extends [never] ? unknown : { readonly unplaced: UnplacedReadingProperty }) {
  const reading = {
    instance: occurrence.instance,
    slot: occurrence.slot,
    template: occurrence.template,
    ...(occurrence.selectedTemplate && { selectedTemplate: occurrence.selectedTemplate }),
    ...(terminal.terminalSource && { terminalSource: terminal.terminalSource }),
    entry: occurrence.entry,
    effectiveSchema: facts.effectiveSchema,
    parent: occurrence.parent,
    path: facts.path,
    types: facts.types,
    ...(facts.isMisfit && { isMisfit: true as const }),
    ...(facts.hasTypeConflict && { hasTypeConflict: true as const }),
    ...(occurrence.typeConflictSchemaPath !== undefined && { typeConflictSchemaPath: occurrence.typeConflictSchemaPath }),
    ...(occurrence.isArrayBranch && { isArrayBranch: true as const }),
    ...(facts.hasChildLayout && { hasChildLayout: true as const }),
    ...(facts.canEditArray && { canEditArray: true as const }),
    ...(facts.arrayTemplate !== undefined && { arrayTemplate: facts.arrayTemplate }),
    ...(facts.isRequired && { isRequired: true as const }),
    ...(facts.hasSplitLayout && { hasSplitLayout: true as const, layoutSource: layout.layoutSource }),
    rank: facts.rank,
    selectedDeclarationIds: facts.selectedDeclarationIds,
    ...(facts.activeGatedBranches && { activeGatedBranches: facts.activeGatedBranches }),
    settings: facts.settings,
    value: captures.value,
    localOutput: captures.localOutput,
    output: captures.output,
    flags: facts.flags,
    strategy: facts.strategy,
    departure: facts.departure,
    context: view.context,
  };
  const assembled: [Unassembled<typeof reading>] extends [never] ? AssembledReading : { readonly unassembled: Unassembled<typeof reading> } = reading;
  return assembled;
}
