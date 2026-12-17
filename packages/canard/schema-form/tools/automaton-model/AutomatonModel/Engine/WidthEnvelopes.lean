import AutomatonModel.Engine.MaterializationProofs
import AutomatonModel.Engine.RuleWrites
import AutomatonModel.Engine.TransitionProofs

namespace AutomatonModel.Engine
open Shape (Slot)

mutual
/-- A value bounds its new array extents independently of the identities it reuses. -/
def Tree.FitsWidth (width : Nat) : Tree → Prop
  | .leaf _ | .cyclic => True
  | .obj fields => Tree.FieldsFitWidth width fields
  | .arr items => items.length ≤ width ∧ Tree.ItemsFitWidth width items
def Tree.FieldsFitWidth (width : Nat) : List (String × Tree) → Prop
  | [] => True
  | (_, child) :: rest => child.FitsWidth width ∧ Tree.FieldsFitWidth width rest
def Tree.ItemsFitWidth (width : Nat) : List Tree → Prop
  | [] => True
  | child :: rest => child.FitsWidth width ∧ Tree.ItemsFitWidth width rest
end

private theorem itemClaims_length (items : List Tree) (members : Slot → List Nat) (slot : Slot)
    (next : Nat) (ids : List Nat) :
    (Tree.itemClaims members slot next items ids).2.2.length = items.length := by
  induction items generalizing next ids with
  | nil => rfl
  | cons child rest ih =>
    simp only [Tree.itemClaims, List.length_cons, ih]

mutual
theorem Tree.claimsWithin_width (tree : Tree) (orders : Slot → List Nat) (slot : Slot)
    (next width : Nat) (fits : tree.FitsWidth width) :
    ∀ e ∈ (tree.claimsWithin orders slot next).1, e.2.arrayWidth ≤ width := by
  cases tree with
  | cyclic => simp [Tree.claimsWithin]
  | leaf => simp [Tree.claimsWithin, Content.arrayWidth]
  | obj fields =>
    intro e mem
    rcases List.mem_cons.mp mem with rfl | below
    · exact Nat.zero_le _
    · exact Tree.entryClaims_width fields orders slot next width fits e below
  | arr items =>
    intro e mem
    rcases List.mem_cons.mp mem with rfl | below
    · simp only [Content.arrayWidth, itemClaims_length]
      exact fits.1
    · exact Tree.itemClaims_width items orders slot next (orders slot) width fits.2 e below

theorem Tree.entryClaims_width (fields : List (String × Tree)) (orders : Slot → List Nat)
    (slot : Slot) (next width : Nat) (fits : Tree.FieldsFitWidth width fields) :
    ∀ e ∈ (Tree.entryClaims orders slot next fields).1, e.2.arrayWidth ≤ width := by
  cases fields with
  | nil => simp [Tree.entryClaims]
  | cons entry rest =>
    obtain ⟨key, tree⟩ := entry
    simp only [Tree.entryClaims]
    split
    · exact Tree.entryClaims_width rest orders slot next width fits.2
    · intro e mem
      rcases List.mem_append.mp mem with head | tail
      · exact tree.claimsWithin_width orders (.prop slot key) next width fits.1 e head
      · exact Tree.entryClaims_width rest orders slot _ width fits.2 e tail

theorem Tree.itemClaims_width (items : List Tree) (orders : Slot → List Nat) (slot : Slot)
    (next : Nat) (ids : List Nat) (width : Nat) (fits : Tree.ItemsFitWidth width items) :
    ∀ e ∈ (Tree.itemClaims orders slot next items ids).1, e.2.arrayWidth ≤ width := by
  cases items with
  | nil => simp [Tree.itemClaims]
  | cons tree rest =>
    intro e mem
    rcases List.mem_append.mp mem with head | tail
    · exact tree.claimsWithin_width orders (.item slot (ids.headD next)) _ width fits.1 e head
    · exact Tree.itemClaims_width rest orders slot _ ids.tail width fits.2 e tail
end

private theorem State.install_width (s : State) (claims : List (Slot × Content)) (cause wave width : Nat)
    (within : s.ArraysWithin width) (bounds : ∀ e ∈ claims, e.2.arrayWidth ≤ width) :
    (s.install claims cause wave).ArraysWithin width := by
  induction claims generalizing s with
  | nil => exact within
  | cons entry tail ih =>
    exact ih _ (s.claim_width entry.1 entry.2 cause wave width within (bounds _ List.mem_cons_self))
      (fun e mem => bounds e (List.mem_cons_of_mem _ mem))

private theorem Work.finishWholeWrite_width (w next : Work) (places : List Place)
    (original target : Slot) (plan : WholePlan) (claims : List (Slot × Content))
    (cause width : Nat) (data : Data) (owner : WriteOwner) (within : next.ArraysWithin width) :
    (w.finishWholeWrite next places original target plan claims cause data owner).ArraysWithin width := by
  refine ⟨within.1, within.2.1, ?_⟩
  intro entry member c found
  rcases List.mem_append.mp member with new | held
  · unfold Work.wholePauseCells at new
    obtain ⟨p, _, rfl⟩ := List.mem_map.mp new
    dsimp only at found
    cases selected : next.state.selectedCell next.overlay p.slot p.lineage with
    | none => simp [selected] at found
    | some stored =>
      simp only [selected, Option.map_some, Option.some.injEq] at found
      subst c
      exact within.selectedCell p.slot p.lineage stored selected
  · exact within.2.2 entry held c found

theorem Work.writeWholeAnswer_width (w : Work) (places : List Place) (slot : Slot)
    (data : Data) (cause width : Nat) (owner : WriteOwner)
    (within : w.ArraysWithin width) (position : SlotPositionsWithin width slot)
    (fits : data.toTree.FitsWidth width) :
    (w.writeWholeAnswer places slot data cause owner).ArraysWithin width := by
  unfold Work.writeWholeAnswer
  dsimp only
  split
  · exact within
  · split
    · split
      · exact within
      · rename_i filled target found
        let plan := WholePlan.make filled.members places target filled.nextItem data.toTree
        let claims := filled.objectClaims target ++ w.wholeClaims places target plan ++ (w.wholeOmissions places target plan).map fun p => (p.slot, Content.scalar none)
        have allBounds : ∀ e ∈ claims, e.2.arrayWidth ≤ width := by
          intro e listed
          rcases List.mem_append.mp listed with first | enders
          · rcases List.mem_append.mp first with parent | provided
            · obtain ⟨_, _, rfl⟩ := List.mem_map.mp parent
              exact Nat.zero_le _
            · exact data.toTree.claimsWithin_width filled.members target filled.nextItem width fits e (List.mem_filter.mp provided).1
          · obtain ⟨_, _, rfl⟩ := List.mem_map.mp enders
            exact Nat.zero_le _
        let reserved := { filled with nextItem := plan.nextItem }
        let cut := (reserved.install claims cause w.wave).endUnlisted
        let records := w.wholeRawSources places target data.toTree cut ++ cut.rawSources
        let installed := { cut with rawSources := records }
        have fillWidth := (w.state.materialize_width filled slot target cause w.wave width within.1 position found).1
        have reservedWidth := reserved.install_width claims cause w.wave width fillWidth allBounds
        change (w.finishWholeWrite { w with state := (if places.any (fun p => p.slot == slot || p.ownsDataBelow slot) then
          installed.refreshWholeAnswer target w.overlay.packs else installed) } places slot target plan claims cause data owner).ArraysWithin width
        have installedWidth : installed.ArraysWithin width :=
          fun e mem => reservedWidth e (List.mem_filter.mp mem).1
        split
        · apply Work.finishWholeWrite_width
          refine ⟨?_, within.2⟩
          have same := congrArg State.cells (installed.refreshContainerPayloads_frame target (installed.rawOwn target ((installed.cell target).map Cell.forReading)) w.overlay.packs)
          change ∀ e ∈ (installed.refreshWholeAnswer target w.overlay.packs).cells, e.2.content.arrayWidth ≤ width
          rw [show (installed.refreshWholeAnswer target w.overlay.packs).cells = installed.cells from same]
          exact installedWidth
        · exact w.finishWholeWrite_width _ _ _ _ _ _ _ _ _ _ ⟨installedWidth, within.2⟩
    · let lineage := Work.writeLineage places slot
      let scope := w.state.replacementScope lineage
      let started := w.startContainers (lineage.filter (·.slot != slot)) cause
      let pair := started.fillInScope places slot cause
      let filled := pair.1
      let target := pair.2
      let orders := fun key => filled.state.selectedMembers filled.overlay key (Work.lineageFor places key)
      let plan := WholePlan.make orders places target filled.state.nextItem data.toTree
      let claims := w.wholeClaims places target plan ++ (w.wholeOmissions places target plan).map fun p => (p.slot, Content.scalar none)
      let reserved := { filled with state := { filled.state with nextItem := plan.nextItem } }
      let staged := claims.foldl (fun current (key, content) => current.stageSource scope key content cause) reserved
      let cells := (staged.overlay.sources.filter (·.scope == scope)).map (fun source => (source.slot, source.cell))
      let rawView := { staged.state with cells }
      let rawSources := w.wholeRawSources places target data.toTree rawView ++ staged.state.rawSources
      let after := { staged with state := { staged.state with rawSources } }
      have allBounds : ∀ e ∈ claims, e.2.arrayWidth ≤ width := by
        intro e listed
        rcases List.mem_append.mp listed with named | omitted
        · exact data.toTree.claimsWithin_width orders target filled.state.nextItem width fits e (List.mem_filter.mp named).1
        · obtain ⟨_, _, rfl⟩ := List.mem_map.mp omitted
          exact Nat.zero_le _
      have startedWidth := w.startContainers_width (lineage.filter (·.slot != slot)) cause width within
      have filledWidth := started.fillInScope_width places slot cause width startedWidth position
      have stage (entries : List (Slot × Content)) (current : Work) (initial : current.ArraysWithin width)
          (all : ∀ e ∈ entries, e.2.arrayWidth ≤ width) :
          (entries.foldl (fun w (key, content) => w.stageSource scope key content cause) current).ArraysWithin width := by
        induction entries generalizing current with
        | nil => exact initial
        | cons e rest ih =>
          exact ih _ (current.stageSource_width scope e.1 e.2 cause width initial (all _ List.mem_cons_self))
            (fun e mem => all e (List.mem_cons_of_mem _ mem))
      change (w.finishWholeWrite after places slot target plan claims cause data owner).ArraysWithin width
      exact w.finishWholeWrite_width _ _ _ _ _ _ _ _ _ _ (stage claims reserved filledWidth allBounds)

theorem Work.writeAnswerAt_width (w : Work) (places : List Place) (slot : Slot) (value : Data)
    (cause width : Nat) (owner : WriteOwner) (within : w.ArraysWithin width)
    (position : SlotPositionsWithin width slot) (fits : value.toTree.FitsWidth width) :
    (w.writeAnswerAt places slot value cause owner).ArraysWithin width := by
  by_cases closed : places.any (·.ownsDataBelow slot) = true
  · simpa only [Work.writeAnswerAt, ite_eq_left closed] using (within)
  · cases value <;> simp only [Work.writeAnswerAt, ite_eq_right closed]
    all_goals first
    | exact w.writeWholeAnswer_width places slot _ cause width owner within position fits
    | split
      · exact w.writeWholeAnswer_width places slot _ cause width owner within position fits
      · exact w.writeScalar_width places slot _ cause width owner within position

private theorem Work.initialObjectOmissions_width (w : Work) (places : List Place) (slot : Slot)
    (fields : ObjectData) (width : Nat) (position : SlotPositionsWithin width slot) :
    ∀ part ∈ w.initialObjectOmissions places slot fields,
      SlotPositionsWithin width part.1 ∧ part.2.toTree.FitsWidth width := by
  intro part listed
  obtain ⟨_, _, found⟩ := List.mem_filterMap.mp listed
  dsimp only at found
  split at found
  · contradiction
  · cases found
    exact ⟨position, trivial⟩

mutual
private theorem Data.initialParts_width (value : Data) (w : Work) (places : List Place) (slot : Slot)
    (onlyEmpty : Bool) (width : Nat) (position : SlotPositionsWithin width slot)
    (fits : value.toTree.FitsWidth width) :
    ∀ part ∈ value.initialParts w places slot onlyEmpty,
      SlotPositionsWithin width part.1 ∧ part.2.toTree.FitsWidth width := by
  unfold Data.initialParts
  split
  · simp
  · split
    · intro part listed
      split at listed
      · rename_i p fields _
        split at listed
        · simp at listed
        · exact ObjectData.initialParts_width fields w places slot onlyEmpty width position fits part listed
      · rename_i p items _
        split at listed
        · simp at listed
        · exact ArrayData.initialParts_width items w places slot onlyEmpty _ 0 width position
            (Nat.zero_add _ ▸ fits.1) fits.2 part listed
      · simp at listed
    · have unchanged : ∀ part ∈ [(slot, value)],
          SlotPositionsWithin width part.1 ∧ part.2.toTree.FitsWidth width := by
        intro part listed
        have same : part = (slot, value) := List.mem_singleton.mp listed
        subst part
        exact ⟨position, fits⟩
      split
      · simp
      · split
        · intro part listed
          split at listed
          · rename_i _ fields
            rcases List.mem_append.mp listed with given | omitted
            · exact ObjectData.initialParts_width fields w places slot onlyEmpty width position fits part given
            · exact w.initialObjectOmissions_width places slot fields width position part omitted
          · rename_i _ items
            dsimp only at listed
            split at listed
            · exact ArrayData.initialParts_width items w places slot onlyEmpty _ 0 width position
                (Nat.zero_add _ ▸ fits.1) fits.2 part listed
            · exact unchanged part listed
          · exact unchanged part listed
        · exact unchanged

private theorem ObjectData.initialParts_width (fields : ObjectData) (w : Work) (places : List Place)
    (slot : Slot) (onlyEmpty : Bool) (width : Nat) (position : SlotPositionsWithin width slot)
    (fits : Tree.FieldsFitWidth width fields.toTreeFields) :
    ∀ part ∈ fields.initialParts w places slot onlyEmpty,
      SlotPositionsWithin width part.1 ∧ part.2.toTree.FitsWidth width := by
  cases fields with
  | nil => simp [ObjectData.initialParts]
  | cons key value rest =>
    intro part listed
    simp only [ObjectData.initialParts, List.mem_append] at listed
    rcases listed with head | tail
    · split at head
      · contradiction
      · exact Data.initialParts_width value w places (.prop slot key) onlyEmpty width position fits.1 part head
    · exact ObjectData.initialParts_width rest w places slot onlyEmpty width position fits.2 part tail

private theorem ArrayData.initialParts_width (items : ArrayData) (w : Work) (places : List Place)
    (slot : Slot) (onlyEmpty : Bool) (order : List Nat) (index width : Nat)
    (position : SlotPositionsWithin width slot) (extent : index + items.toTreeItems.length ≤ width)
    (fits : Tree.ItemsFitWidth width items.toTreeItems) :
    ∀ part ∈ items.initialParts w places slot onlyEmpty order index,
      SlotPositionsWithin width part.1 ∧ part.2.toTree.FitsWidth width := by
  cases items with
  | nil => simp [ArrayData.initialParts]
  | cons value rest =>
    intro part listed
    simp only [ArrayData.initialParts, List.mem_append] at listed
    simp only [ArrayData.toTreeItems, List.length_cons] at extent
    rcases listed with head | tail
    · have bound : SlotPositionsWithin width ((order.head?.map (.item slot)).getD (.vacant slot index)) := by
        cases order with
        | nil => exact ⟨position, by omega⟩
        | cons id rest => exact position
      exact Data.initialParts_width value w places _ onlyEmpty width bound fits.1 part head
    · exact ArrayData.initialParts_width rest w places slot onlyEmpty order.tail (index + 1) width
        position (by omega) fits.2 part tail
end

theorem Work.writeAnswer_width (w : Work) (places : List Place) (slot : Slot) (value : Data)
    (cause width : Nat) (owner : WriteOwner) (within : w.ArraysWithin width)
    (position : SlotPositionsWithin width slot) (fits : value.toTree.FitsWidth width) :
    (w.writeAnswer places slot value cause owner).ArraysWithin width := by
  have allParts : ∀ e ∈ w.answerParts places slot value owner,
      SlotPositionsWithin width e.1 ∧ e.2.toTree.FitsWidth width := by
    unfold Work.answerParts
    split
    · simp
    · split
      · exact Data.initialParts_width value w places slot _ width position fits
      · intro part listed
        have same : part = (slot, value) := List.mem_singleton.mp listed
        subst part
        exact ⟨position, fits⟩
  have visit (parts : List (Slot × Data)) (start : Work) (bounded : start.ArraysWithin width)
      (each : ∀ e ∈ parts, SlotPositionsWithin width e.1 ∧ e.2.toTree.FitsWidth width) :
      (parts.foldl (fun next (target, part) =>
        next.writeAnswerAt places target part cause owner) start).ArraysWithin width := by
    induction parts generalizing start with
    | nil => exact bounded
    | cons head tail ih =>
      have headFits := each head List.mem_cons_self
      exact ih _ (start.writeAnswerAt_width places head.1 head.2 cause width owner bounded
        headFits.1 headFits.2) (fun e listed => each e (List.mem_cons_of_mem _ listed))
  exact visit _ w within allParts

/-- An authored source can establish a common width by bounding the data its rules return. -/
def Form.AnswersFit (F : Form) (width : Nat) : Prop :=
  ∀ d ∈ F.declarations, ∀ rule ∈ d.rules, ∀ inputs value,
    rule.formula.run inputs = .set (some value) → value.toTree.FitsWidth width

def Equation.AnswersFit (e : Equation) (width : Nat) : Prop :=
  match e.body with
  | .gate _ => True
  | .formula run => ∀ inputs value, run inputs = .set (some value) → value.toTree.FitsWidth width

def RuleAnswer.FitsWidth (answer : RuleAnswer) (width : Nat) : Prop :=
  match answer with
  | .set (some value) => value.toTree.FitsWidth width
  | _ => True

theorem Answer.checked_width (key : EquationKey) (run : List Reading → Answer) (input : List Reading)
    (answer : RuleAnswer) (width : Nat)
    (valid : ∀ input value, run input = .set (some value) → value.toTree.FitsWidth width)
    (h : (run input).checked key = .ok answer) : answer.FitsWidth width := by
  cases found : run input with
  | threw => simp [found, Answer.checked] at h
  | keep => cases (Except.ok.inj (found ▸ h)).symm; trivial
  | set reading =>
    cases (Except.ok.inj (found ▸ h)).symm
    cases reading with
    | none => trivial
    | some value => exact valid input value found

private theorem Equation.silentAt_width (d : Declaration) (slot : Slot) (index : Nat)
    (blockers : List Nat) (needed : Bool) (eq : Equation)
    (listed : eq ∈ Equation.silentAt d slot index blockers needed) (width : Nat) : eq.AnswersFit width := by
  cases needed with
  | false => contradiction
  | true =>
    have same := List.mem_singleton.mp listed
    subst eq
    intro _ _ impossible
    contradiction

theorem Form.equations_width (F : Form) (s : State) (overlay : SourceOverlay) (eq : Equation)
    (inForm : eq ∈ (F.equations s overlay).toList) (width : Nat) (bounded : F.AnswersFit width) :
    eq.AnswersFit width := by
  have inBound : eq ∈ (F.boundEquations (Form.selectedOrders s overlay (F.project s overlay))).toList := by
    unfold Form.equations at inForm
    dsimp only at inForm
    split at inForm
    · exact inForm
    · rw [Array.toList_filter] at inForm
      exact (List.mem_filter.mp inForm).1
  unfold Form.boundEquations at inBound
  obtain ⟨⟨d, id, slots⟩, declared, present⟩ := List.mem_flatMap.mp inBound
  obtain ⟨⟨authored, occurrence⟩, inDeclarations, same⟩ := List.mem_map.mp declared
  cases same
  dsimp only at present
  obtain ⟨slot, _, here⟩ := List.mem_flatMap.mp present
  rcases List.mem_append.mp here with gateOrFormula | silent
  · rcases List.mem_append.mp gateOrFormula with gate | actual
    · cases active : d.active with
      | none => simp [active] at gate
      | some check =>
        simp only [active, Option.map_some, Option.toList_some, List.mem_singleton] at gate
        subst eq
        trivial
    · obtain ⟨⟨rule, index⟩, inRules, selected⟩ := List.mem_filterMap.mp actual
      have declared : d ∈ F.declarations := by
        have h := (List.mem_map (f := Prod.fst)).mpr ⟨_, inDeclarations, rfl⟩
        rwa [List.zipIdx_map_fst] at h
      have belongs : rule ∈ d.rules := by
        have h := (List.mem_map (f := Prod.fst)).mpr ⟨_, inRules, rfl⟩
        rwa [List.zipIdx_map_fst] at h
      split at selected
      · split at selected
        · contradiction
        · cases selected
          change ∀ inputs value, _ → _
          split
          · exact fun inputs value h => bounded d declared rule belongs _ value h
          · exact bounded d declared rule belongs
      · contradiction
  · exact Equation.silentAt_width _ _ _ _ _ eq silent width

end AutomatonModel.Engine
