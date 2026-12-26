import Checks.Recurrence.AfterWrite.Comparison

namespace Checks.Recurrence.AfterWrite.Selected

open Wave.Algebra Wave.Schema Wave.Schema.Controls Wave.Recurrence Checks.Schema.Activity

-- The list is the original candidate field order, including fields
-- with no selected declaration. There is no list of active writers.
variable {N I J : Type} [DecidableEq N] [DecidableEq I] [DecidableEq J]
  (rule : String → Interpretation N) (live : String → Bool) (raw : Fields N)
  (keys : List String)
  (formula : String → Option I) (expr : String → I → Formula N)
  (handler : String → Option J)
  (body : String → J → Option N → Inject.RootValue N → Inject.Ordered.Batch N)
  (lastF : String → Option (I × List (Option N)))
  (lastH : String → Option (J × Option N))

-- Each fold changes the proposed fields only. Every read, including
-- the target of a first formula, is from the same incoming snapshot.
def propose : Fields N :=
  let read := fun k => observedNumber (rule k) (live k) (raw.read k)
  let derived := keys.foldl (fun fields k =>
    let ask := (formula k).bind fun i =>
      let args := (expr k i).readings read
      answer (fun z => (expr k z.1).eval z.2) (lastF k) (i, args)
        (Lifecycle.observe (rule k) (live k) (raw.read k))
    match ask with
    | none => fields
    | some v => fields.write k (v.map Value.number)) raw
  keys.foldl (fun fields k =>
    match handler k with
    | none => fields
    | some j =>
      if lastH k = some (j, read k) then fields
      else fields.overlay (body k j (read k) read)) derived

-- Selections already exclude inactive fields. They may differ from
-- the previous selections, including loss or restoration of a writer.
theorem quiet
    (formulas : ∀ k ∈ keys, lastF k = (formula k).map fun i =>
      (i, (expr k i).readings (fun k => observedNumber (rule k) (live k) (raw.read k))))
    (handlers : ∀ k ∈ keys, lastH k = (handler k).map fun j =>
      (j, observedNumber (rule k) (live k) (raw.read k))) :
    propose rule live raw keys formula expr handler body lastF lastH = raw := by
  induction keys with
  | nil => rfl
  | cons k ks ih =>
    have quietF : ((formula k).bind fun i =>
        answer (fun z => (expr k z.1).eval z.2) (lastF k)
          (i, (expr k i).readings (fun k => observedNumber (rule k) (live k) (raw.read k)))
          (Lifecycle.observe (rule k) (live k) (raw.read k))) = none := by
      rw [formulas k (by simp)]
      cases formula k <;> simp [answer]
    have rest := ih (fun e h => formulas e (List.mem_cons_of_mem _ h))
      (fun e h => handlers e (List.mem_cons_of_mem _ h))
    unfold propose at rest ⊢
    dsimp only
    rw [List.foldl_cons, List.foldl_cons, quietF]
    cases h : handler k with
    | none => exact rest
    | some j =>
      dsimp only
      rw [handlers k (by simp), h]
      simp only [Option.map_some, ↓reduceIte]
      exact rest

-- Once both histories agree, any further check depending on the
-- calculation through its proposed originals can use the incoming
-- originals instead. This also covers a change of the field types.
theorem reduce (check : Fields N → Prop) :
    let read := fun k => observedNumber (rule k) (live k) (raw.read k)
    let seenF := fun k => (formula k).map fun i => (i, (expr k i).readings read)
    let seenH := fun k => (handler k).map fun j => (j, read k)
    let fields := propose rule live raw keys formula expr handler body lastF lastH
    (check fields ∧ keys.map seenF = keys.map lastF ∧ keys.map seenH = keys.map lastH) ↔
    check raw ∧ (∀ k ∈ keys, lastF k = seenF k) ∧ (∀ k ∈ keys, lastH k = seenH k) := by
  intro read seenF seenH fields
  rw [List.map_eq_map_iff, List.map_eq_map_iff]
  have same (f : ∀ k ∈ keys, lastF k = seenF k) (h : ∀ k ∈ keys, lastH k = seenH k) :
      fields = raw := quiet rule live raw keys formula expr handler body lastF lastH f h
  constructor
  · rintro ⟨ok, f, h⟩
    have a := fun k hk => (f k hk).symm
    have b := fun k hk => (h k hk).symm
    exact ⟨same a b ▸ ok, a, b⟩
  · rintro ⟨ok, f, h⟩
    exact ⟨(same f h).symm ▸ ok, fun k hk => (f k hk).symm, fun k hk => (h k hk).symm⟩

-- Reuse the original lifecycle and protection comparison. Only the
-- histories with declaration identities are compared, not their old
-- unlabelled encodings inside the carrier.
theorem fixed_iff {g : Schema N} (s : State g) (defaults p : Fields N)
    (ready : First.view p s.data = s.data)
    (support : ∀ k, active g.gates s.flags k = false → p.read k = none) :
    let graph := (current g s).derived
    let read := graph.read s.data.core.fields
    let seenF := fun k => (formula k).map fun i => (i, (expr k i).readings read)
    let seenH := fun k => (handler k).map fun j => (j, read k)
    let fields := propose (fun _ => graph.rule) graph.active s.data.core.fields keys
      formula expr handler body lastF lastH
    let data := {s.data with core.fields := fields}
    let t := finish g s.flags (First.view p data)
    let u := Transition.complete defaults s t
    (u.data.core.fields = s.data.core.fields ∧ u.flags = s.flags ∧
      Transition.carry defaults s t p = p ∧
      keys.map seenF = keys.map lastF ∧ keys.map seenH = keys.map lastH) ↔
    evaluate g.rule g.gates s.data.core.fields s.flags = s.flags ∧
      (∀ k ∈ keys, lastF k = seenF k) ∧ (∀ k ∈ keys, lastH k = seenH k) := by
  intro graph read seenF seenH fields data t u
  let unchanged := fun proposed : Fields N =>
    let updated := finish g s.flags (First.view p {s.data with core.fields := proposed})
    let done := Transition.complete defaults s updated
    done.data.core.fields = s.data.core.fields ∧ done.flags = s.flags ∧
      Transition.carry defaults s updated p = p
  have cmp : unchanged s.data.core.fields ↔
      evaluate g.rule g.gates s.data.core.fields s.flags = s.flags := by
    have law := Comparison.originals_iff defaults s p s.data ready support
    exact ⟨fun h => (law.mp h).1, fun h => law.mpr ⟨h, fun _ _ _ => rfl⟩⟩
  refine Iff.trans ?_ (Iff.trans (reduce (fun _ => graph.rule) graph.active s.data.core.fields
    keys formula expr handler body lastF lastH unchanged) (and_congr_left' cmp))
  exact ⟨fun ⟨a,b,c,d⟩ => ⟨⟨a,b,c⟩,d⟩, fun ⟨⟨a,b,c⟩,d⟩ => ⟨a,b,c,d⟩⟩

#print axioms reduce
#print axioms propose
#print axioms quiet
#print axioms fixed_iff

end Checks.Recurrence.AfterWrite.Selected
