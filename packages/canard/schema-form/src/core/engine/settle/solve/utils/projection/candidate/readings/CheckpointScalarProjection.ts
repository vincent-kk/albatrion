import { EMPTY_ARRAY } from '@winglet/common-utils/constant';

import { selectFacetDeclarations } from '../../../../../../blueprint';
import type { EffectiveSchema } from '../../../../../../blueprint';
import type { FieldReading } from '../../../../../types/solvedState';
import type { FieldSource } from '../../../../../types/sourceState';
import type { ModelValue } from '../../../../../types/modelData';
import type { ProjectedField } from '../../../../types/projectedField';
import { expandDeclarationBinding } from '../../../selection/declarationBinding';
import { readSelectedControl } from '../../../selection/readSelectedControl';
import { readSelectedDefault } from '../../../selection/readSelectedDefault';
import { readCheckpointBindings } from '../rows/readCheckpointBindings';
import type { CheckpointRow } from '../rows/CheckpointRow';

/** Certified row-backed reading before an observer demands its declaration bindings. */
export class CheckpointScalarProjection implements Extract<ProjectedField, { isLive: true }> {
  /** Certified scalar rows publish in the observed layout. */
  readonly isLive: true = true;
  /** The selected reading consumes only its own source, with no child layout. */
  readonly strategy: 'terminal' = 'terminal';
  /** This occurrence publishes no children. */
  readonly hasChildLayout = false;
  /** This is the admitted row itself. */
  readonly isDormantLayout = false;
  /** Terminal proof leaves no branches to open. */
  readonly children = EMPTY_ARRAY;
  private __facets__: ProjectedField['facets'] | undefined;

  /**
   * Pin the metadata and value channels to one immutable occurrence.
   * @param __row__ - Earlier row supplying the proven binding coordinates
   * @param __reading__ - Existing reading payload that owns the selected metadata
   * @param source - Current installed raw source
   * @param effective - Complete effective schema at the certified layout
   * @param value - Interpreted value proven against the previous reading
   * @param output - Local output proven against the previous reading
   * @param __chosen__ - Rechecked selected declarations when gates are undecided
   * @param __declarations__ - Bindings already expanded for that check
   */
  constructor(
    private readonly __row__: CheckpointRow,
    private readonly __reading__: FieldReading,
    readonly source: FieldSource,
    readonly effective: EffectiveSchema,
    readonly value: ModelValue,
    readonly output: ModelValue,
    private readonly __chosen__: ProjectedField['selected'] | undefined,
    private __declarations__: ProjectedField['declarations'] | undefined,
    readonly isSuppliedByFormula = false,
  ) {}

  /** Reopen the same source and interpretation with a visible held formula. */
  withFormulaSupply(): CheckpointScalarProjection {
    return new CheckpointScalarProjection(this.__row__, this.__reading__, this.source,
      this.effective, this.value, this.output, this.__chosen__, this.__declarations__, true);
  }

  /** Authored occurrence that owns the reading. */
  get template() { return this.__row__.template; }
  /** Selected edge of the typed occurrence. */
  get entry() { return this.__row__.entry; }
  /** Placeholder kind associated with this row's shape. */
  get inactiveKind() { return this.template.kind; }
  /** Concrete pointer fixed in the completed checkpoint. */
  get pointer() { return this.__reading__.context.dataPath; }
  /** Array operation availability proven by the published strategy. */
  get canEditArray() { return this.__reading__.canEditArray === true; }
  /** Selected template supplying aligned array positions. */
  get arrayTemplate() { return this.__reading__.arrayTemplate; }
  /** Required status published at the typed slot. */
  get isRequired() { return this.__reading__.isRequired === true; }
  /** Concrete preorder of the certified row. */
  get rank() { return this.__reading__.rank; }
  /** Schema anchor of the selected template. */
  get schemaPath() { return this.__reading__.context.schemaPath; }
  /** Handler schema from the same observed reading. */
  get schema() { return this.__reading__.context.jsonSchema; }
  /** Ordered kinds checked against the occurrence proof. */
  get types() { return this.__reading__.types; }
  /** Indicates whether the typing rule chose its static fallback. */
  get hasTypeConflict() { return this.__reading__.hasTypeConflict === true; }
  /** Installed raw source consumed before interpretation. */
  get held() { return this.source.value; }
  /** Selected raw source with no supplying ancestor. */
  get raw() { return this.source.value; }
  /** Selected storage channel of the certified reading. */
  get hasSplitLayout() { return this.__reading__.hasSplitLayout === true; }
  /** Rejection status from the reading of the same raw value. */
  get isMisfit() { return this.__reading__.isMisfit === true; }

  /** Expand authored declarations only when a consumer asks for them. */
  get declarations() {
    return this.__declarations__ ??= readCheckpointBindings(this.__row__).map(expandDeclarationBinding);
  }

  /** Ordered selection at the requesting canonical prefix. */
  get selected() { return this.__chosen__ ?? this.declarations; }
  /** Reopen the selected schema facets once for this observation. */
  get facets() { return this.__facets__ ??= selectFacetDeclarations(this.selected); }
  /** Current formula declaration, including an explicitly cleared control. */
  get derivedChoice() { return readSelectedControl(this.facets, 'derived'); }

  /** Default setting and its receiving authored declaration. */
  get defaultChoice() {
    const rule = readSelectedDefault(this.facets);
    const target = rule && this.declarations.find(({ role }) => role === 'declaration');
    return rule && target ? { rule, target } : undefined;
  }
}
