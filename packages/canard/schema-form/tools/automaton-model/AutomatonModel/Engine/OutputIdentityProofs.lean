import AutomatonModel.Engine.OutputProofs

namespace AutomatonModel.Shape

/-- Rename item identities while leaving typed positions and object property names in place. -/
def Slot.renameItems (id : Nat → Nat) : Slot → Slot
  | .root => .root
  | .prop owner key => .prop (owner.renameItems id) key
  | .item owner number => .item (owner.renameItems id) (id number)
  | .vacant owner position => .vacant (owner.renameItems id) position

theorem Slot.renameItems_injective (id : Nat → Nat) (injective : Function.Injective id) :
    Function.Injective (Slot.renameItems id) := by
  intro a b equal
  induction a generalizing b <;> cases b <;> simp [Slot.renameItems] at equal ⊢
  · exact ⟨by apply_assumption <;> exact equal.1, equal.2⟩
  · exact ⟨by apply_assumption <;> exact equal.1, injective equal.2⟩
  · exact ⟨by apply_assumption <;> exact equal.1, equal.2⟩

end AutomatonModel.Shape

namespace AutomatonModel.Engine
open Shape (Slot)

def Content.renameItems (id : Nat → Nat) : Content → Content
  | .array members => .array (members.map id)
  | atom => atom

def Lifetime.renameItems (id : Nat → Nat) (p : Lifetime) : Lifetime :=
  { p with slot := p.slot.renameItems id }

def Place.renameItems (id : Nat → Nat) (p : Place) : Place :=
  { p with slot := p.slot.renameItems id, owners := p.owners.map (Lifetime.renameItems id) }

private def renameSources (id : Nat → Nat) (children : List (Slot × α)) : List (Slot × α) :=
  children.map (fun (slot, value) => (slot.renameItems id, value))

private theorem lookup_rename (id : Nat → Nat) (inj : Function.Injective id)
    (children : List (Slot × α)) (slot : Slot) :
    (renameSources id children).lookup (slot.renameItems id) = children.lookup slot := by
  induction children with
  | nil => rfl
  | cons entry rest ih =>
    rcases entry with ⟨key, value⟩
    by_cases same : slot = key
    · subst key
      simp [renameSources]
    · have renamed : slot.renameItems id ≠ key.renameItems id :=
        fun h => same (Slot.renameItems_injective id inj h)
      rw [renameSources, List.map_cons, lookup_step, lookup_step]
      simp only [beq_iff_eq, same, renamed, ite_false]
      exact ih

private theorem object_fields_rename (id : Nat → Nat) (inj : Function.Injective id)
    (raw : Data) (keys : List String) (children : List (Slot × Composed)) (slot : Slot) :
    objectFields raw keys (renameSources id children) (slot.renameItems id) =
      objectFields raw keys children slot := by
  have found (key : String) :
      (renameSources id children).lookup (.prop (slot.renameItems id) key) =
        children.lookup (.prop slot key) := lookup_rename id inj children (.prop slot key)
  simp only [objectFields, found]

private theorem array_items_rename (id : Nat → Nat) (inj : Function.Injective id)
    (p : Place) (raw : Data) (members : List Nat) (left right : Slot → Data)
    (stored : ∀ slot, right (slot.renameItems id) = left slot) (children : List (Slot × Composed)) :
    arrayValues (p.renameItems id) raw (members.map id) right (renameSources id children) =
      arrayValues p raw members left children := by
  unfold arrayValues
  simp only [List.isEmpty_map]
  split
  · rfl
  · rw [List.zipIdx_map, List.map_map]
    apply List.map_congr_left
    intro entry _
    rcases entry with ⟨number, index⟩
    simp only [Function.comp_apply, Prod.map_apply, id_eq]
    change (p.renameItems id).memberValue index
      ((renameSources id children).lookup ((Slot.item p.slot number).renameItems id))
      (right ((Slot.item p.slot number).renameItems id)) = _
    rw [lookup_rename id inj, stored]
    rfl

private theorem reading_payload_rename (id : Nat → Nat) (c : Content) :
    (c.renameItems id).emptyPayload = c.emptyPayload := by
  cases c <;> rfl

private theorem layout_rename (id : Nat → Nat) (p : Place) (c : Option Content) :
    (p.renameItems id).layout (c.map (Content.renameItems id)) = p.layout c := by
  unfold Place.layout
  change (if !p.output.authored then _ else _) = _
  have same (sample : Option Content) :
      (sample.map (Content.renameItems id)).bind (fun source => convert p.accepted source.emptyPayload) =
      sample.bind (fun source => convert p.accepted source.emptyPayload) := by
    cases sample with
    | none => rfl
    | some content => simp [reading_payload_rename]
  simp [Place.renameItems, same]

private theorem omission_rename (id : Nat → Nat) (inj : Function.Injective id)
    (p : Place) (value : Data) : (p.renameItems id).omit value = p.omit value := by
  have root : p.slot.renameItems id = .root ↔ p.slot = .root := by
    refine ⟨fun eq => Slot.renameItems_injective id inj eq, ?_⟩
    intro eq
    simp [eq, Slot.renameItems]
  simp [Place.omit, Place.omitsValue, Place.renameItems, root]

private theorem emptyItem_rename (id : Nat → Nat) (p : Place) (value : Data) :
    (p.renameItems id).isEmptyItem value = p.isEmptyItem value := by
  cases found : p.slot <;> simp [Place.renameItems, Place.isEmptyItem, Slot.renameItems, found]

private theorem members_rename (id : Nat → Nat) (source : Option Content) :
    installedMembers (source.map (Content.renameItems id)) = (installedMembers source).map id := by
  cases source with
  | none => rfl
  | some content => cases content <;> rfl

private theorem compose_renamed (id : Nat → Nat) (inj : Function.Injective id)
    (p : Place) (leftCell rightCell : Option ReadCell)
    (content : rightCell.map ReadCell.content = (leftCell.map ReadCell.content).map (Content.renameItems id))
    (raw : Data) (left right : Slot → Data) (stored : ∀ slot, right (slot.renameItems id) = left slot)
    (children : List (Slot × Composed)) :
    composePlace (p.renameItems id) rightCell raw right (renameSources id children) =
      composePlace p leftCell raw left children := by
  unfold composePlace
  rw [content, layout_rename, omission_rename id inj]
  have accepted :
      rightCell.bind (fun c => convert (p.renameItems id).accepted c.content.emptyPayload) =
      leftCell.bind (fun c => convert p.accepted c.content.emptyPayload) := by
    change (rightCell.bind fun c => convert p.accepted c.content.emptyPayload) = _
    have same := congrArg (·.bind (fun c => convert p.accepted c.emptyPayload)) content
    simpa [Option.bind_map, Function.comp_def, reading_payload_rename] using same
  have arrayOutput (items : List Data) : (p.renameItems id).publishedArray items = p.publishedArray items := rfl
  have sameStrategy : (p.renameItems id).output.terminal = p.output.terminal := rfl
  rw [sameStrategy]
  by_cases terminal : p.output.terminal = true
  · simp only [terminal, ite_true, emptyItem_rename]
    rfl
  simp only [terminal]
  generalize p.layout (leftCell.map ReadCell.content) = kind
  cases kind <;>
    simp only [accepted, emptyItem_rename, arrayOutput, members_rename] <;> try rfl
  · change p.omit (Data.obj (reorderProperties _ (objectFields _ _ _ (p.slot.renameItems id)))) = _
    rw [object_fields_rename id inj]
    rfl
  · have sameKinds : (p.renameItems id).accepted = p.accepted := rfl
    simp only [sameKinds, array_items_rename id inj p _ _ left right stored children]

private theorem foldSources_rename (id : Nat → Nat) (inj : Function.Injective id)
    (places : List Place) (readLeft readRight : Place → Option ReadCell)
    (leftOwn rightOwn : Slot → Option ReadCell → Data) (leftItem rightItem : Slot → Data)
    (content : ∀ p ∈ places,
      (readRight (p.renameItems id)).map ReadCell.content =
        ((readLeft p).map ReadCell.content).map (Content.renameItems id))
    (own : ∀ p ∈ places,
      rightOwn (p.slot.renameItems id) (readRight (p.renameItems id)) = leftOwn p.slot (readLeft p))
    (stored : ∀ slot, rightItem (slot.renameItems id) = leftItem slot) :
    foldSources composePlace (places.map (Place.renameItems id)) readRight rightOwn rightItem =
      renameSources id (foldSources composePlace places readLeft leftOwn leftItem) := by
  induction places with
  | nil => rfl
  | cons p rest ih =>
    let q := p.renameItems id
    let a := readLeft p
    let b := readRight q
    let initial := foldSources composePlace rest readLeft leftOwn leftItem
    let renamed := foldSources composePlace (rest.map (Place.renameItems id)) readRight rightOwn rightItem
    have after : renamed = renameSources id initial :=
      ih (fun child h => content child (List.mem_cons_of_mem _ h))
        (fun child h => own child (List.mem_cons_of_mem _ h))
    have contentHere : b.map ReadCell.content = (a.map ReadCell.content).map (Content.renameItems id) :=
      content p List.mem_cons_self
    have ownHere : rightOwn q.slot b = leftOwn p.slot a := own p List.mem_cons_self
    have value : composePlace q b (leftOwn p.slot a) rightItem (renameSources id initial) =
        composePlace p a (leftOwn p.slot a) leftItem initial :=
      compose_renamed id inj p a b contentHere _ leftItem rightItem stored initial
    change (q.slot, ⟨composePlace q b (rightOwn q.slot b) rightItem renamed,
      Kind.nodeType q.accepted⟩) :: renamed =
      (p.slot.renameItems id, ⟨composePlace p a (leftOwn p.slot a) leftItem initial,
      Kind.nodeType p.accepted⟩) :: renameSources id initial
    rw [ownHere, after, value]
    rfl

def State.rawAssociations (s : State) : List (Slot × Data) :=
  s.rawSources.map fun raw => (raw.slot, raw.value)

private theorem rawItem_lookup (s : State) (slot : Slot) :
    s.rawItem slot = (s.rawAssociations.lookup slot).getD .absent := by
  unfold State.rawItem State.rawAssociations
  induction s.rawSources with
  | nil => rfl
  | cons raw rest ih =>
    by_cases same : raw.slot = slot
    · simp [same]
    · have different : slot ≠ raw.slot := Ne.symm same
      simpa [List.find?_cons, lookup_step, same, different] using ih

theorem State.raw_items_correspond (before after : State) (id : Nat → Nat) (inj : Function.Injective id)
    (associations : after.rawAssociations =
      before.rawAssociations.map (fun (slot, value) => (slot.renameItems id, value))) (slot : Slot) :
    after.rawItem (slot.renameItems id) = before.rawItem slot := by
  rw [rawItem_lookup, rawItem_lookup, associations]
  exact congrArg (·.getD .absent) (lookup_rename id inj before.rawAssociations slot)

/-- The chosen rows and actual sources match, while item identities and claim dates may change. -/
structure State.OutputCorrespondence (before after : State) (id : Nat → Nat) : Prop where
  injective : Function.Injective id
  layout : after.live = before.live.map (Place.renameItems id)
  sources : ∀ p ∈ before.live,
    (after.readCell {} (p.renameItems id)).map ReadCell.content =
      ((before.readCell {} p).map ReadCell.content).map (Content.renameItems id)
  ownPayloads : ∀ p ∈ before.live,
    after.rawOwn (p.slot.renameItems id) (after.readCell {} (p.renameItems id)) =
      before.rawOwn p.slot (before.readCell {} p)
  itemPayloads : ∀ slot, after.rawItem (slot.renameItems id) = before.rawItem slot

theorem State.out_preserves_correspondence (before after : State) (id : Nat → Nat)
    (same : before.OutputCorrespondence after id) : after.out = before.out := by
  have sources := foldSources_rename id same.injective before.live (before.readCell {}) (after.readCell {})
    before.rawOwn after.rawOwn before.rawItem after.rawItem same.sources same.ownPayloads same.itemPayloads
  unfold State.out State.outputs outputCells
  simp only [State.withPacks_empty]
  rw [same.layout, sources, lookup_composed_value, lookup_composed_value]
  exact congrArg (fun value => (value.map Composed.value).getD .absent)
    (lookup_rename id same.injective _ .root)

/-- A completed reload preserves the output when its solved sources still correspond. -/
theorem reload_preserves_output (F : Form) (s : State) (id : Nat → Nat)
    (_finished : (step F s (.load s.out.toTree)).outcome = .finished)
    (same : s.OutputCorrespondence (step F s (.load s.out.toTree)).state id) :
    (step F s (.load s.out.toTree)).state.out = s.out :=
  s.out_preserves_correspondence _ id same

end AutomatonModel.Engine

/-- info: 'AutomatonModel.Engine.State.out_preserves_correspondence' depends on axioms: [propext, Classical.choice, Quot.sound] -/
#guard_msgs in #print axioms AutomatonModel.Engine.State.out_preserves_correspondence
/-- info: 'AutomatonModel.Engine.reload_preserves_output' depends on axioms: [propext, Classical.choice, Quot.sound] -/
#guard_msgs in #print axioms AutomatonModel.Engine.reload_preserves_output
