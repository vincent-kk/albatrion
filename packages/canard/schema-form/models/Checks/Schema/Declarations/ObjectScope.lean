import Wave.Schema.Branch.Laws
import Checks.Schema.Field

namespace Wave.Schema.Declarations.ObjectScope

open Wave.Algebra Wave.Schema

-- The value has already been read. Each site checks its required
-- keys and chooses its own property or additional-property predicate.
-- Overlapping patterns can be supplied as a combined local check.
variable {D N : Type} (ds : List D) (declared : D → String → Bool)

theorem by_key (required : D → String → Prop)
    (property extra : D → String → Value N → Prop)
    (view : Object String (Value N)) :
    (∀ d ∈ ds,
      (∀ k, required d k → view.has k = true) ∧
      ∀ k v, view.read k = some v →
        if declared d k then property d k v else extra d k v) ↔
    (∀ k, (∃ d ∈ ds, required d k) → view.has k = true) ∧
      ∀ k v, view.read k = some v →
        (∀ d ∈ ds, declared d k = true → property d k v) ∧
        (∀ d ∈ ds, declared d k = false → extra d k v) := by
  constructor
  · intro checks
    constructor
    · rintro k ⟨d, mem, req⟩
      exact (checks d mem).1 k req
    · intro k v value
      constructor <;> intro d mem h <;> simpa [h] using (checks d mem).2 k v value
  · rintro ⟨needs, checks⟩ d mem
    refine ⟨fun k req => needs k ⟨d, mem, req⟩, ?_⟩
    intro k v value
    cases h : declared d k with
    | true => exact (checks k v value).1 d mem h
    | false => exact (checks k v value).2 d mem h

-- Exact scope of a proposed shortcut: pool all property names and
-- keep a single closed flag. Ignore value constraints and required.
theorem pool_iff (closed : D → Bool) :
    let individual := fun k => ∀ d ∈ ds, closed d = true → declared d k = true
    let pooled := fun k => (∃ d ∈ ds, declared d k = true) ∨ ∀ d ∈ ds, closed d = false
    (∀ view : Object String (Value Nat),
      (∀ k, view.has k = true → individual k) ↔ (∀ k, view.has k = true → pooled k)) ↔
      ∀ k, (∃ d ∈ ds, declared d k = true) → individual k := by
  intro individual pooled
  constructor
  · intro exactView k found
    let obj : Object String (Value Nat) := Object.empty.write k (some .null)
    have one (j) : obj.has j = true ↔ j = k := by
      rw [← Object.isSome_read]
      by_cases h : j = k <;> simp [obj, Object.read_write_at, h]
    apply (exactView obj).mpr _ k ((one k).mpr rfl)
    intro j hit
    rw [(one j).mp hit]
    exact Or.inl found
  · intro subset view
    constructor
    · intro valid k hit
      by_cases any : ∃ d ∈ ds, closed d = true
      · obtain ⟨d, mem, cl⟩ := any
        exact Or.inl ⟨d, mem, valid k hit d mem cl⟩
      · exact Or.inr fun d mem => Bool.eq_false_iff.mpr (fun cl => any ⟨d, mem, cl⟩)
    · intro valid k hit
      rcases valid k hit with found | openAll
      · exact subset k found
      · intro d mem cl
        rw [openAll d mem] at cl
        contradiction

-- An optional restriction on raw input can disappear entirely in
-- the read object. The required check must then see an absent key.
theorem required_read (child : String → Value N → Option (Value N))
    (raw : Object String (Value N)) (k : String) :
    (Branch.bindings raw child).has k = true ↔
      ∃ v w, raw.read k = some v ∧ child k v = some w := by
  rw [← Object.isSome_read, Branch.read_bindings]
  cases raw.read k with
  | none => simp
  | some v => cases h : child k v <;> simp [h]

theorem lost_input :
    let raw := Object.empty.write "x" (some (Value.string (Number := Nat) "abc"))
    let view := Branch.bindings raw (fun _ => Checks.Schema.Field.numeric.apply)
    raw.has "x" = true ∧ view.has "x" = false := ⟨rfl, rfl⟩

theorem pooled_names_differ :
    let names := fun (d : Bool) (k : String) => k == (if d then "x" else "y")
    let both := [true, false]
    let present := ["x"]
    present.all (fun k => both.any (fun d => names d k)) = true ∧
    both.all (fun d => present.all (names d)) = false := by decide

-- Two required fields must satisfy the same alternative. No pair of
-- independent field predicates can express the diagonal relation.
theorem alternatives_need_scope :
    let sameBranch := fun x y : Bool => (x = false ∧ y = false) ∨ (x = true ∧ y = true)
    ¬ ∃ p q : Bool → Prop, ∀ x y, sameBranch x y ↔ p x ∧ q y := by
  intro sameBranch
  rintro ⟨p, q, eq⟩
  have left := ((eq false false).mp (.inl ⟨rfl, rfl⟩)).1
  have right := ((eq true true).mp (.inr ⟨rfl, rfl⟩)).2
  have mixed := (eq false true).mpr ⟨left, right⟩
  simp [sameBranch] at mixed

#print axioms alternatives_need_scope
#print axioms by_key
#print axioms pool_iff
#print axioms required_read
#print axioms lost_input
#print axioms pooled_names_differ

-- These are validation outcomes on a fixed read object. No waves.
#eval IO.println <| Id.run do
  let row := fun xs => "| " ++ String.intercalate " | " xs ++ " |"
  let cases := [("{}", []), ("{x: 1}", ["x"]), ("{y: 1}", ["y"]), ("{x: 1, y: 1}", ["x", "y"])]
  let names := ["x", "y"]
  let head := ["view", "closed x", "closed y", "allOf", "pooled names"]
  let mut table := [row head, row (head.map fun _ => "---")]
  for (view, keys) in cases do
    let accepts := fun k => keys.all (· == k)
    table := table ++ [row [view, toString (accepts "x"), toString (accepts "y"),
      toString (names.all accepts), toString (keys.all fun k => names.any (· == k))]]
  return String.intercalate "\n" table

end Wave.Schema.Declarations.ObjectScope
