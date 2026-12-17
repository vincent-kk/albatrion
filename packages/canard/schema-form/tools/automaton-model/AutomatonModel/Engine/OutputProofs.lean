import AutomatonModel.Engine.FixedProofs

namespace AutomatonModel.Engine
open Shape (Slot)

theorem Place.omit_nonempty (p : Place) (v : Data) (h : v.isEmpty = false) :
    p.omit v = v := by
  simp [Place.omit, Place.omitsValue, h]

theorem Place.omit_idempotent (p : Place) (v : Data) :
    p.omit (p.omit v) = p.omit v := by
  by_cases h : p.omitsValue v = true
  · simp [Place.omit, h]
  · simp [Place.omit, h]

private theorem dropWhile_twice (test : α → Bool) (items : List α) :
    (items.dropWhile test).dropWhile test = items.dropWhile test := by
  induction items with
  | nil => rfl
  | cons first rest ih =>
    cases answer : test first <;> simp [List.dropWhile, answer, ih]

private theorem mem_dropWhile_nonmatch (test : α → Bool) (items : List α) (v : α)
    (present : v ∈ items) (h : test v = false) : v ∈ items.dropWhile test := by
  induction items with
  | nil => simp at present
  | cons first rest ih =>
    cases result : test first
    · simpa [List.dropWhile, result] using present
    · have tail : v ∈ rest := by
        rcases List.mem_cons.mp present with rfl | tail
        · simp_all
        · exact tail
      simpa [List.dropWhile, result] using ih tail

theorem Data.trimTrailing_idempotent (items : List Data) :
    Data.trimTrailing (Data.trimTrailing items) = Data.trimTrailing items := by
  simp [Data.trimTrailing, dropWhile_twice]

theorem Data.trimTrailing_only_empty (items : List Data) (v : Data)
    (present : v ∈ items) (h : v.isTrailingEmpty = false) : v ∈ Data.trimTrailing items := by
  unfold Data.trimTrailing
  rw [List.mem_reverse]
  exact mem_dropWhile_nonmatch _ _ v (by simpa using present) h

theorem Data.trimTrailing_sublist (items : List Data) :
    (Data.trimTrailing items).Sublist items := by
  simpa [Data.trimTrailing] using (List.dropWhile_sublist (l := items.reverse) Data.isTrailingEmpty).reverse

theorem Data.trimTrailing_decomposition (items : List Data) :
    ∃ suffix, items = Data.trimTrailing items ++ suffix ∧ suffix.all Data.isTrailingEmpty = true := by
  refine ⟨(items.reverse.takeWhile Data.isTrailingEmpty).reverse, ?_, ?_⟩
  · have pieces := congrArg List.reverse
      (List.takeWhile_append_dropWhile (l := items.reverse) (p := Data.isTrailingEmpty))
    simpa only [List.reverse_reverse, List.reverse_append, Data.trimTrailing] using pieces.symm
  · rw [List.all_reverse]
    exact List.all_takeWhile

private theorem object_fields (fields : List (String × Data)) :
    (fields.foldr (fun (key, value) rest => ObjectData.cons key value rest) .nil).toList = fields := by
  induction fields with
  | nil => rfl
  | cons pair rest ih =>
    rcases pair with ⟨key, value⟩
    simp [ObjectData.toList, ih]

theorem Data.at_mkObject (fields : List (String × Data)) (key : String) :
    (Data.obj fields).at [.property key] = (fields.lookup key).bind Data.reading := by
  unfold Data.obj Data.at
  rw [object_fields]
  rfl

private theorem lookup_in (entry : List (String × Data)) (key : String) (value : Data)
    (found : entry.lookup key = some value) : (key, value) ∈ entry := by
  obtain ⟨before, after, same, _⟩ := List.lookup_eq_some_iff.mp found
  rw [same]
  simp

private theorem retention_reorders_only (order : List String) (fields : List (String × Data))
    (pair : String × Data) (found : pair ∈ reorderProperties order fields) : pair ∈ fields := by
  unfold reorderProperties at found
  rcases List.mem_append.mp found with earlier | later
  · obtain ⟨key, _, lookup⟩ := List.mem_filterMap.mp earlier
    cases entry : fields.lookup key with
    | none => simp [entry] at lookup
    | some value =>
      simp only [entry, Option.map_some, Option.some.injEq] at lookup
      subst pair
      exact lookup_in fields key value entry
  · exact (List.mem_filter.mp later).1

private theorem hidden_key_has_no_entry (p : Place) (raw : Data) (children : List (Slot × Composed))
    (key : String) (declared : key ∈ p.output.objectKeys)
    (hidden : children.lookup (.prop p.slot key) = none) (value : Data) :
    (key, value) ∉ objectFields raw p.output.objectKeys children p.slot := by
  intro found
  unfold objectFields at found
  rcases List.mem_append.mp found with live | extra
  · obtain ⟨name, _, answer⟩ := List.mem_filterMap.mp live
    cases h : children.lookup (.prop p.slot name) with
    | none => simp [h] at answer
    | some child =>
      cases output : child.value <;> simp [h, output] at answer
      all_goals
        have same := answer.1
        rw [same, hidden] at h
        contradiction
  · cases raw <;> simp_all [List.mem_filter]

/-- Omitted fields cannot leak through the retained raw keys of their parent. -/
theorem compose_no_hidden_property (p : Place) (cell : Option ReadCell) (raw : Data)
    (items : Slot → Data) (children : List (Slot × Composed)) (key : String)
    (object : p.layout (cell.map ReadCell.content) = .object) (open_ : p.output.terminal = false)
    (declared : key ∈ p.output.objectKeys) (hidden : children.lookup (.prop p.slot key) = none) :
    (composePlace p cell raw items children).at [.property key] = none := by
  let fields := reorderProperties (p.output.options.propertyOrder.getD [])
    (objectFields (if (convert p.accepted raw).isSome then raw else .absent)
      p.output.objectKeys children p.slot)
  have localOutput : composePlace p cell raw items children = p.omit (Data.obj fields) := by
    simp [composePlace, object, fields, open_]
  rw [localOutput]
  unfold Place.omit
  split
  · rfl
  · rw [Data.at_mkObject]
    have absent : ∀ candidate, (key, candidate) ∉ fields := by
      intro candidate belongs
      exact hidden_key_has_no_entry p _ children key declared hidden candidate (retention_reorders_only _ _ _ belongs)
    cases found : fields.lookup key with
    | none => rfl
    | some value => exact (absent value (lookup_in _ _ _ found)).elim

/-- The output of a local scalar lane with a rejected source is absent. -/
theorem compose_rejects_scalar (p : Place) (cell : ReadCell) (raw : Data)
    (items : Slot → Data) (children : List (Slot × Composed))
    (lane : p.layout (some cell.content) = .union)
    (rejected : convert p.accepted cell.content.emptyPayload = none)
    (whole : p.output.terminal = true → convert p.accepted raw = none) :
    composePlace p (some cell) raw items children = .absent := by
  by_cases terminal : p.output.terminal = true
  · simp [composePlace, terminal, whole terminal, Place.omit, Place.omitsValue, Data.isEmpty]
  · simp [composePlace, terminal, lane, rejected, Place.omit, Place.omitsValue, Data.isEmpty]

theorem convert_absent (kinds : List Kind) : convert kinds .absent = none := by
  simp [convert, Data.isMember]

/-- A rejected raw payload contributes no entries to a composed container. -/
theorem compose_ignores_rejected_raw (p : Place) (cell : Option ReadCell) (raw : Data)
    (items : Slot → Data) (children : List (Slot × Composed))
    (rejected : convert p.accepted raw = none) :
    composePlace p cell raw items children = composePlace p cell .absent items children := by
  simp [composePlace, rejected, convert_absent]

private theorem sourceFold_missing (compose) (places : List Place) (cell : Place → Option ReadCell)
    (raw : Slot → Option ReadCell → Data) (item : Slot → Data) (slot : Slot)
    (missing : ∀ p ∈ places, p.slot ≠ slot) :
    (foldSources compose places cell raw item).lookup slot = none := by
  induction places with
  | nil => rfl
  | cons p rest ih =>
    have neq : slot ≠ p.slot := Ne.symm (missing p List.mem_cons_self)
    have gone := ih (fun child h => missing child (List.mem_cons_of_mem _ h))
    simp only [foldSources] at gone
    simp only [foldSources, List.foldr_cons, lookup_step, gone]
    simp [neq]

theorem lookup_composed_value (contents : List (Slot × Composed)) (slot : Slot) :
    (composedValues contents).lookup slot = (contents.lookup slot).map Composed.value := by
  induction contents with
  | nil => rfl
  | cons entry rest ih =>
    rcases entry with ⟨key, actual⟩
    by_cases same : slot = key
    · subst key
      simp [composedValues]
    · unfold composedValues at ih
      simpa [composedValues, lookup_step, same] using ih

private theorem sourceFold_focus (compose) (earlier : List Place) (p : Place) (later : List Place)
    (cell : Place → Option ReadCell) (raw : Slot → Option ReadCell → Data) (item : Slot → Data)
    (first : ∀ q ∈ earlier, q.slot ≠ p.slot) :
    (foldSources compose (earlier ++ p :: later) cell raw item).lookup p.slot =
      some ⟨compose p (cell p) (raw p.slot (cell p)) item (foldSources compose later cell raw item),
        Kind.nodeType p.accepted⟩ := by
  induction earlier with
  | nil =>
    simp only [List.nil_append, foldSources, List.foldr_cons, List.lookup_cons_self]
  | cons q rest ih =>
    have excluded : p.slot ≠ q.slot := Ne.symm (first q List.mem_cons_self)
    have later := ih (fun current h => first current (List.mem_cons_of_mem _ h))
    unfold foldSources at later ⊢
    simp only [List.cons_append, List.foldr_cons, lookup_step, beq_iff_eq, excluded, ite_false]
    simpa only [beq_iff_eq] using later

/-- Each admitted object omits a declared child that is missing from the solved layout. -/
theorem State.output_omits_hidden_property (s : State) (p : Place) (key : String)
    (present : p ∈ s.live) (unique : (s.live.map Place.slot).Nodup)
    (object : s.layout {} p = .object) (open_ : p.output.terminal = false) (declared : key ∈ p.output.objectKeys)
    (hidden : ∀ q ∈ s.live, q.slot ≠ .prop p.slot key) :
    ((s.outputs s.live).lookup p.slot).bind (·.at [.property key]) = none := by
  obtain ⟨earlier, later, divided⟩ := List.mem_iff_append.mp present
  have unique' : ((earlier.map Place.slot) ++ p.slot :: later.map Place.slot).Nodup := by
    simpa [divided] using unique
  have first (q : Place) (existsEarlier : q ∈ earlier) : q.slot ≠ p.slot :=
    (List.nodup_append.mp unique').2.2 q.slot (List.mem_map.mpr ⟨q, existsEarlier, rfl⟩)
      p.slot List.mem_cons_self
  have noChild := sourceFold_missing composePlace later (s.readCell {}) s.rawOwn s.rawItem
    (.prop p.slot key) (fun q belongs => hidden q (divided ▸ List.mem_append_right _
      (List.mem_cons_of_mem _ belongs)))
  have branch : p.layout ((s.readCell {} p).map ReadCell.content) = .object := by
    simpa [State.layout, State.readCell, Cell.forReading, Option.map_map, Function.comp_def] using object
  unfold State.outputs outputCells
  simp only [State.withPacks_empty]
  rw [divided, lookup_composed_value, sourceFold_focus _ _ _ _ _ _ _ first]
  exact compose_no_hidden_property p (s.readCell {} p) (s.rawOwn p.slot (s.readCell {} p))
    s.rawItem (foldSources composePlace later (s.readCell {}) s.rawOwn s.rawItem) key branch open_ declared noChild

/-- A declared root property absent from the layout cannot be reintroduced by a kept payload. -/
theorem State.out_no_hidden_field (s : State) (root : Place) (rest : List Place) (key : String)
    (layout : s.live = root :: rest) (atRoot : root.slot = .root)
    (object : s.layout {} root = .object) (open_ : root.output.terminal = false) (declared : key ∈ root.output.objectKeys)
    (hidden : ∀ p ∈ rest, p.slot ≠ .prop .root key) :
    s.out.at [.property key] = none := by
  have noChild := sourceFold_missing composePlace rest (s.readCell {}) s.rawOwn s.rawItem
    (.prop root.slot key) (by simpa [atRoot] using hidden)
  have branch : root.layout ((s.readCell {} root).map ReadCell.content) = .object := by
    simpa [State.layout, State.readCell, Cell.forReading, Option.map_map, Function.comp_def] using object
  unfold State.out State.outputs outputCells
  simp only [State.withPacks_empty]
  rw [layout]
  simpa [atRoot, foldSources, composedValues] using
    compose_no_hidden_property root (s.readCell {} root)
      (s.rawOwn root.slot (s.readCell {} root)) s.rawItem
      (foldSources composePlace rest (s.readCell {}) s.rawOwn s.rawItem) key branch open_ declared noChild

/-- A hidden templated item uses the authored fallback even if the retained source has a value. -/
theorem array_hidden_position (p : Place) (raw : Data) (members : List Nat)
    (items : Slot → Data) (children : List (Slot × Composed)) (index id : Nat) (kind : Kind)
    (atIndex : members[index]? = some id)
    (templated : p.placeholderKind index = some kind)
    (hidden : children.lookup (.item p.slot id) = none) :
    (arrayValues p raw members items children)[index]? = some kind.placeholder := by
  have nonempty : members.isEmpty = false := by
    cases members with
    | nil => simp at atIndex
    | cons _ _ => rfl
  simp [arrayValues, nonempty, List.getElem?_zipIdx, atIndex, hidden, Place.memberValue, templated]

private theorem same_unique_key (fields : List (String × Data))
    (unique : (fields.map Prod.fst).Nodup) (a b : String × Data)
    (inA : a ∈ fields) (inB : b ∈ fields) (same : a.1 = b.1) : a = b := by
  induction fields with
  | nil => simp at inA
  | cons first rest ih =>
    have parts : first.1 ∉ rest.map Prod.fst ∧ (rest.map Prod.fst).Nodup := List.nodup_cons.mp unique
    rcases List.mem_cons.mp inA with rfl | tailA <;> rcases List.mem_cons.mp inB with rfl | tailB
    · rfl
    · exact (parts.1 (List.mem_map.mpr ⟨b, tailB, same.symm⟩)).elim
    · exact (parts.1 (List.mem_map.mpr ⟨a, tailA, same⟩)).elim
    · exact ih parts.2 tailA tailB

/-- Key order never changes the object delivered to an expression. -/
theorem Data.object_expression_ignores_order (left right : ObjectData)
    (same : left.expressionEntries.Perm right.expressionEntries)
    (unique : (left.expressionEntries.map Prod.fst).Nodup) :
    (Data.object left).forExpression = (Data.object right).forExpression := by
  let le : (String × Data) → (String × Data) → Bool := fun a b => a.1 ≤ b.1
  have trans (a b c : String × Data) (ab : le a b = true) (bc : le b c = true) :
      le a c = true :=
    decide_eq_true (Std.le_trans (of_decide_eq_true ab) (of_decide_eq_true bc))
  have total (a b : String × Data) : (le a b || le b a) = true := by
    rcases (Std.le_total (a := a.1) (b := b.1)) with ab | ba
    · simp [le, ab]
    · simp [le, ba]
  have leftSorted := List.mergeSort_perm left.expressionEntries le
  have rightSorted := List.mergeSort_perm right.expressionEntries le
  have sameSorted : (left.expressionEntries.mergeSort le).Perm (right.expressionEntries.mergeSort le) :=
    leftSorted.trans (same.trans rightSorted.symm)
  apply congrArg Data.obj
  apply List.Perm.eq_of_pairwise (le := fun a b => le a b = true)
  · intro a b hasA hasB ab ba
    exact same_unique_key _ unique a b (leftSorted.mem_iff.mp hasA)
      (same.mem_iff.mpr (rightSorted.mem_iff.mp hasB))
      (Std.le_antisymm (of_decide_eq_true ab) (of_decide_eq_true ba))
  · exact List.pairwise_mergeSort trans total _
  · exact List.pairwise_mergeSort trans total _
  · exact sameSorted

private theorem foldSources_congr (compose) (places : List Place) (left right : Place → Option ReadCell)
    (own : Slot → Option ReadCell → Data) (item : Slot → Data)
    (same : ∀ p ∈ places, left p = right p) :
    foldSources compose places left own item = foldSources compose places right own item := by
  induction places with
  | nil => rfl
  | cons p rest ih =>
    unfold foldSources
    simp only [List.foldr_cons, same p List.mem_cons_self]
    have equal := ih (fun child h => same child (List.mem_cons_of_mem _ h))
    unfold foldSources at equal
    rw [equal]

/-- On compatible, equally selected layouts, stored sources determine the same output. -/
theorem State.same_sources_same_output (s t : State) (layout : s.live = t.live)
    (left : ∀ p ∈ s.live, s.replacementScope p.lineage = [])
    (right : ∀ p ∈ t.live, t.replacementScope p.lineage = [])
    (cells : s.cells = t.cells) (raw : s.rawSources = t.rawSources) (packed : s.packedSources = t.packedSources) :
    s.out = t.out := by
  have same (p : Place) (present : p ∈ s.live) : s.readCell {} p = t.readCell {} p := by
    unfold State.readCell State.selectedCell State.cell
    rw [left p present, right p (layout ▸ present), cells]
  have own : s.rawOwn = t.rawOwn := by
    funext slot cell
    simp [State.rawOwn, raw, packed]
  have item : s.rawItem = t.rawItem := by
    funext slot
    simp [State.rawItem, raw]
  unfold State.out State.outputs outputCells
  simp only [State.withPacks_empty]
  rw [← layout, own, item, foldSources_congr _ _ _ _ _ _ same]

theorem settled_narrowing_widening (F : Form) (before after : State)
    (left : before.Settled F) (right : after.Settled F)
    (reopened : before.live = after.live)
    (unwritten : before.cells = after.cells) (sources : before.rawSources = after.rawSources)
    (packed : before.packedSources = after.packedSources) :
    before.out = after.out :=
  before.same_sources_same_output after reopened left.compatible right.compatible unwritten sources packed

/-- For an ordinary subscription, the published output and typed address determine its value. -/
theorem State.published_reader_uses_output (s t : State) (place : Slot) (up : Nat)
    (path : List AddressStep) (same : s.out = t.out)
    (position : s.outputAddress s.live {} (climb up place) = t.outputAddress t.live {} (climb up place)) :
    s.readPublished s.live place up path {} = t.readPublished t.live place up path {} := by
  change (s.out.at (s.outputAddress s.live {} (climb up place) ++ path)).map Data.forExpression =
    (t.out.at (t.outputAddress t.live {} (climb up place) ++ path)).map Data.forExpression
  rw [same, position]

/-- In a type selector only an address identical to the target observes its original source. -/
def Ref.observesPublication (addresses : Slot → List AddressStep) (target : Slot) : Ref → Prop
  | .stored _ _ | .hostSource => False
  | .typeValue up path => addresses target ≠ addresses (climb up target) ++ path
  | _ => True

theorem State.published_reference_uses_output (s t : State) (target : Slot) (ref : Ref)
    (published : ref.observesPublication (s.outputAddress s.live {}) target)
    (same : s.out = t.out) (context : s.context = t.context)
    (addresses : s.outputAddress s.live {} = t.outputAddress t.live {}) :
    s.read s.live target ref = t.read t.live target ref := by
  have value (up : Nat) (path : List AddressStep) :=
    s.published_reader_uses_output t target up path same (congrFun addresses (climb up target))
  cases ref with
  | stored _ _ | hostSource => exact False.elim published
  | context _ => simp [State.read, State.readSnapshot, State.readUsing, context]
  | value up path => exact value up (path.map .property)
  | atValue up path => exact value up path
  | count up path => exact congrArg (·.bind Data.lengthReading) (value up (path.map .property))
  | atCount up path => exact congrArg (·.bind Data.lengthReading) (value up path)
  | typeValue up path =>
    have left : s.outputAddress s.live {} target ≠
        s.outputAddress s.live {} (climb up target) ++ path := published
    have right : t.outputAddress t.live {} target ≠
        t.outputAddress t.live {} (climb up target) ++ path := by
      rw [← addresses]
      exact left
    simpa [State.read, State.readSnapshot, State.readUsing, State.readPublished, left, right] using value up path

mutual
/-- Published objects have no own undefined key. An array may still contain undefined. -/
def Data.hasDefinedObjectKeys : Data → Prop
  | .object fields => fields.hasDefinedKeys
  | .array items => items.haveDefinedObjectKeys
  | _ => True
def ObjectData.hasDefinedKeys : ObjectData → Prop
  | .nil => True
  | .cons _ child rest => child ≠ .absent ∧ child.hasDefinedObjectKeys ∧ rest.hasDefinedKeys
def ArrayData.haveDefinedObjectKeys : ArrayData → Prop
  | .nil => True
  | .cons child rest => child.hasDefinedObjectKeys ∧ rest.haveDefinedObjectKeys
end

private theorem Data.toTree_keeps_key (value : Data) (supplied : value ≠ .absent) :
    value.toTree.isOmitted = false := by
  cases value <;> simp_all [Data.toTree, Tree.isOmitted]

mutual
/-- The value itself survives reification as an input, up to undefined object keys. -/
theorem Data.toTree_data (value : Data) (defined : value.hasDefinedObjectKeys) :
    value.toTree.data = value := by
  cases value with
  | object fields =>
    exact congrArg Data.object (ObjectData.toTreeFields_data fields defined)
  | array items =>
    exact congrArg Data.array (ArrayData.toTreeItems_data items defined)
  | _ => rfl

theorem ObjectData.toTreeFields_data (fields : ObjectData) (defined : fields.hasDefinedKeys) :
    Tree.fieldsData fields.toTreeFields = fields := by
  cases fields with
  | nil => rfl
  | cons key child rest =>
    have facts : child ≠ .absent ∧ child.hasDefinedObjectKeys ∧ rest.hasDefinedKeys := defined
    simp [ObjectData.toTreeFields, Tree.fieldsData, Data.toTree_keeps_key child facts.1,
      Data.toTree_data child facts.2.1, ObjectData.toTreeFields_data rest facts.2.2]

theorem ArrayData.toTreeItems_data (items : ArrayData) (defined : items.haveDefinedObjectKeys) :
    Tree.itemsData items.toTreeItems = items := by
  cases items with
  | nil => rfl
  | cons child rest =>
    have facts : child.hasDefinedObjectKeys ∧ rest.haveDefinedObjectKeys := defined
    simp [ArrayData.toTreeItems, Tree.itemsData,
      Data.toTree_data child facts.1, ArrayData.toTreeItems_data rest facts.2]
end

end AutomatonModel.Engine

/-- info: 'AutomatonModel.Engine.Place.omit_idempotent' depends on axioms: [propext, Classical.choice] -/
#guard_msgs in #print axioms AutomatonModel.Engine.Place.omit_idempotent
/-- info: 'AutomatonModel.Engine.Data.trimTrailing_idempotent' depends on axioms: [propext, Classical.choice] -/
#guard_msgs in #print axioms AutomatonModel.Engine.Data.trimTrailing_idempotent
/-- info: 'AutomatonModel.Engine.Data.trimTrailing_only_empty' depends on axioms: [propext, Classical.choice] -/
#guard_msgs in #print axioms AutomatonModel.Engine.Data.trimTrailing_only_empty
/-- info: 'AutomatonModel.Engine.compose_no_hidden_property' depends on axioms: [propext, Classical.choice, Quot.sound] -/
#guard_msgs in #print axioms AutomatonModel.Engine.compose_no_hidden_property
/-- info: 'AutomatonModel.Engine.compose_rejects_scalar' depends on axioms: [propext, Classical.choice, Quot.sound] -/
#guard_msgs in #print axioms AutomatonModel.Engine.compose_rejects_scalar
/-- info: 'AutomatonModel.Engine.settled_narrowing_widening' depends on axioms: [propext, Classical.choice, Quot.sound] -/
#guard_msgs in #print axioms AutomatonModel.Engine.settled_narrowing_widening
/-- info: 'AutomatonModel.Engine.State.published_reader_uses_output' depends on axioms: [propext, Classical.choice, Quot.sound] -/
#guard_msgs in #print axioms AutomatonModel.Engine.State.published_reader_uses_output
/-- info: 'AutomatonModel.Engine.State.out_no_hidden_field' depends on axioms: [propext, Classical.choice, Quot.sound] -/
#guard_msgs in #print axioms AutomatonModel.Engine.State.out_no_hidden_field
/-- info: 'AutomatonModel.Engine.compose_ignores_rejected_raw' depends on axioms: [propext, Classical.choice, Quot.sound] -/
#guard_msgs in #print axioms AutomatonModel.Engine.compose_ignores_rejected_raw
/-- info: 'AutomatonModel.Engine.Data.toTree_data' depends on axioms: [propext, Classical.choice] -/
#guard_msgs in #print axioms AutomatonModel.Engine.Data.toTree_data
/-- info: 'AutomatonModel.Engine.Data.trimTrailing_decomposition' depends on axioms: [propext, Classical.choice, Quot.sound] -/
#guard_msgs in #print axioms AutomatonModel.Engine.Data.trimTrailing_decomposition
/-- info: 'AutomatonModel.Engine.State.published_reference_uses_output' depends on axioms: [propext, Classical.choice, Quot.sound] -/
#guard_msgs in #print axioms AutomatonModel.Engine.State.published_reference_uses_output
/-- info: 'AutomatonModel.Engine.array_hidden_position' depends on axioms: [propext, Classical.choice, Quot.sound] -/
#guard_msgs in #print axioms AutomatonModel.Engine.array_hidden_position
/-- info: 'AutomatonModel.Engine.Data.object_expression_ignores_order' depends on axioms: [propext, Classical.choice, Quot.sound] -/
#guard_msgs in #print axioms AutomatonModel.Engine.Data.object_expression_ignores_order
/-- info: 'AutomatonModel.Engine.State.output_omits_hidden_property' depends on axioms: [propext, Classical.choice, Quot.sound] -/
#guard_msgs in #print axioms AutomatonModel.Engine.State.output_omits_hidden_property
