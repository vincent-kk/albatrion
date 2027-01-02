import Checks.Schema.Graph.Evaluation

open Wave.StepWave

namespace Wave.Schema.Graph.Evaluation

open Wave.Algebra Wave.Algebra.Value.Path

variable {N D : Type} (a : Input N D) (before after : String → Option (Value N))

-- Exact path criterion. A prefix need only agree on whether it is
-- present. At the destination the ordered declarations must agree.
theorem entry (p : List Step) (ds : List D) :
    resolve a before p = some ds ↔ present a before p ∧ labels a before p = ds := by
  change (follow (edges a before) [] p).map (labels a before) = some ds ↔ _
  have proj (q : List Step) : follow (edges a before) [] p = some q → q = p :=
    fun h => ((projected_path _ _ _ p q).mp h).1
  have live : (follow (edges a before) [] p).isSome = true ↔ present a before p := by
    have h := reachable a before p
    unfold resolve at h
    rw [Option.isSome_map] at h
    exact h
  rw [← live]
  cases h : follow (edges a before) [] p with
  | none => simp
  | some q => rw [proj q h]; simp

theorem reuse_at (p : List Step)
    (slot : read? (a.root before) p = none ↔ read? (a.root after) p = none)
    (unchanged : ∀ q r, p = q ++ r → ∀ d ∈ a.parts q, ∀ u ∈ a.sources q d,
      a.view before u = a.view after u) :
    resolve a before p = resolve a after p := by
  have label : labels a before p = labels a after p :=
    Nested.locality _ _ _ _ _ _ (unchanged p [] (List.append_nil p).symm)
  have eligible (q : List Step) (k : Step) (r : List Step) (eq : p = q ++ k :: r)
      (d : D) (mem : d ∈ a.parts (q ++ [k])) :
      Nested.eligible a.sources a.test (a.view before) (q ++ [k]) d =
      Nested.eligible a.sources a.test (a.view after) (q ++ [k]) d := by
    apply congrArg (a.test d)
    apply List.map_congr_left
    exact unchanged (q ++ [k]) r (by simpa using eq) d mem
  have live : present a before p ↔ present a after p := by
    unfold present
    simp only [Ne,slot]
    apply and_congr_right
    intro _
    constructor
    · intro here q k r eq
      obtain ⟨d,mem,h⟩ := here q k r eq
      exact ⟨d,mem,(eligible q k r eq d mem).symm.trans h⟩
    · intro here q k r eq
      obtain ⟨d,mem,h⟩ := here q k r eq
      exact ⟨d,mem,(eligible q k r eq d mem).trans h⟩
  have eq (ds : List D) : resolve a before p = some ds ↔ resolve a after p = some ds := by
    rw [entry, entry, live, label]
  cases h : resolve a before p with
  | some ds => exact ((eq ds).mp h).symm
  | none =>
    cases e : resolve a after p with
    | none => rfl
    | some ds => rw [(eq ds).mpr e] at h; contradiction

theorem reuse (visit : List Step → Bool)
    (safe : ∀ p, visit p = false →
      (read? (a.root before) p = none ↔ read? (a.root after) p = none) ∧
      ∀ q r, p = q ++ r → ∀ d ∈ a.parts q, ∀ u ∈ a.sources q d,
        a.view before u = a.view after u) :
    (fun p => if visit p then resolve a after p else resolve a before p) = resolve a after := by
  funext p
  cases h : visit p with
  | true => rfl
  | false => exact reuse_at a before after p (safe p h).1 (safe p h).2

#print axioms entry
#print axioms reuse_at
#print axioms reuse

end Wave.Schema.Graph.Evaluation
