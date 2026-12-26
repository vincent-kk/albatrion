import Checks.Schema.Graph.Nested
import Checks.Schema.Graph.Repetition
import Wave.Schema.Lifecycle.Defaults.Laws

namespace Wave.Schema.Graph.ParentOnly

open Wave.Algebra Wave.Algebra.Value.Path Wave.Schema

variable {X N D : Type} (children : X → Object Step X) (root : X)

-- The incoming form value may contain extra data. Only paths with
-- actual occurrences can be used as independent field sources.
def source (view : Option (Value N)) (p : List Step) :=
  if (follow children root p).isSome then (read? view p).join else none

theorem absent_subtree (view : Option (Value N)) (p suffix : List Step)
    (absent : follow children root p = none) :
    source children root view (p ++ suffix) = none := by
  simp [source, follow_append, absent]

-- The parent value includes extras. Its immediate field sources and
-- all paths under those sources agree across any change of extras.
theorem below_parent (before after : Object String (Value N))
    (fields : Object String (Option (Value N)))
    (domain : ∀ k, (children root).has (.key k) = fields.has k)
    (p : List Step) (nonempty : p ≠ []) :
    source children root (some (.object (before.overlay fields))) p =
      source children root (some (.object (after.overlay fields))) p := by
  cases p with
  | nil => contradiction
  | cons k q =>
    cases k with
    | index i =>
      simp [source, read?, positions, Array.ofObject]
    | key name =>
      cases h : fields.read name with
      | none =>
        have absent : (children root).has (.key name) = false := by
          rw [domain, ← Object.isSome_read, h]; rfl
        simp [source, follow, Object.read, absent]
      | some v => simp [source, read?, Value.fields, h]

theorem independent (before after : Object String (Value N))
    (fields : Object String (Option (Value N)))
    (domain : ∀ k, (children root).has (.key k) = fields.has k)
    (parts : List Step → List D)
    (sources : List Step → D → List (List Step))
    (test : D → List (Option (Value N)) → Bool) (p : List Step)
    (noParent : ∀ d ∈ parts p, [] ∉ sources p d) :
    let select := fun extras : Object String (Value N) =>
      let get := source children root (some (.object (extras.overlay fields)))
      (parts p).filter (Nested.eligible sources test get p)
    select before = select after := by
  intro select
  apply Nested.locality
  intro d mem q used
  exact below_parent children root before after fields domain q
    (fun eq => noParent d mem (eq ▸ used))

-- An absent reading still reserves its key. Dropping an extra on
-- collision prevents it from returning even when the field hides.
theorem collision (extras : Object String (Value N)) (key : String)
    (rule : Interpretation N) (fallback raw : Option (Value N)) :
    let clean := extras.write key none
    let initial := Lifecycle.start rule true fallback raw
    let shown := (Object.empty : Object String (Option (Value N))).write key
      (some (Field.read rule initial))
    (clean.overlay shown).read key = Field.read rule initial ∧
      (clean.overlay Object.empty).read key = none ∧
      (extras.overlay shown) = clean.overlay shown ∧
      (extras.overlay Object.empty = clean.overlay Object.empty ↔ extras.read key = none) := by
  intro clean initial shown
  refine ⟨by simp [shown], by simp [clean], ?_, ?_⟩
  · apply Object.ext
    intro k
    by_cases eq : k = key <;> simp [shown, clean, Object.read_write_at, eq]
  · rw [Object.overlay_empty, Object.overlay_empty]
    constructor
    · intro h
      exact (congrArg (fun f => f.read key) h).trans (Object.read_write _ _ _)
    · intro h
      unfold clean
      rw [← h, Object.write_read]

#print axioms absent_subtree
#print axioms below_parent
#print axioms independent
#print axioms collision

end Wave.Schema.Graph.ParentOnly
