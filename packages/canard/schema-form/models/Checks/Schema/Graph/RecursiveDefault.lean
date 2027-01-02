import Checks.Schema.Graph.Repetition
import Wave.Schema.Lifecycle.Laws

namespace Wave.Schema.Graph

open Wave.Algebra Wave.Algebra.Value.Path Wave.Schema

-- One row template declares a single array. Each existing position
-- reuses the row template. We need only the first default item to be
-- an empty object when the array is nonempty.
theorem recursive_default {N : Type} (rule : Interpretation N)
    (key : String) (a : Wave.Algebra.Array (Value N))
    (first : ∀ h : 0 < a.length, a.read ⟨0, h⟩ = some (.object Object.empty)) :
    let blank := some (Value.object (Number := N) Object.empty)
    let empty := some (Value.array (Number := N) (Array.ofItems []))
    let supplied := some (Value.object (Object.empty.write key empty))
    let enter := fun o : Object String (Value N) =>
      Lifecycle.start (rule.select [.array]) true (some (.array a)) (o.read key)
    ∃ children : Option (Value N) → Object Step (Option (Value N)),
      (∀ o k, (children (some (.object o))).read k =
        match k with
        | .key n => if n = key then some (enter o) else none
        | .index _ => none) ∧
      (∀ b k, (children (some (.array b))).read k =
        match k with
        | .key _ => none
        | .index i => read? (some (.array b)) [.index i]) ∧
      FiniteBelow children supplied ∧
      (FiniteBelow children blank ↔ a.length = 0) := by
  classical
  intro blank empty supplied enter
  obtain ⟨slots, atIndex, noKey, _⟩ := recursive_items blank
  let children := fun x : Option (Value N) => match x with
    | some (.object o) => Object.empty.write (Step.key key) (some (enter o))
    | _ => slots x
  have stop (b : Wave.Algebra.Array (Value N)) (zero : b.length = 0) :
      FiniteBelow children (some (.array b)) := by
    apply (finite_iff_children _ _).mpr
    rintro (name | i) y edge
    · simp [children, noKey] at edge
    · have out : (positions (some (.array b))).length ≤ i := by simp [zero]
      simp [children, atIndex, read?_outside _ [] i out] at edge
  have row (o : Object String (Value N)) (finite : FiniteBelow children (enter o)) :
      FiniteBelow children (some (.object o)) := by
    apply (finite_iff_children _ _).mpr
    intro k y edge
    by_cases same : k = .key key
    · simp [children, same] at edge
      exact edge ▸ finite
    · simp [children, Object.write, same] at edge
  refine ⟨children, ?_, ?_, ?_, ?_⟩
  · rintro o (n | i) <;> simp [children, Object.write]
  · rintro b (n | i) <;> simp [children, noKey, atIndex]
  · apply row
    have keep : enter (Object.empty.write key empty) = empty := by
      unfold enter
      rw [Object.read_write]
      rfl
    rw [keep]
    exact stop _ rfl
  constructor
  · intro finite
    apply Nat.eq_zero_of_not_pos
    intro pos
    have down : (children blank).read (.key key) = some (some (.array a)) :=
      Object.read_write _ _ _
    have back : (children (some (.array a))).read (.index 0) = some blank := by
      change (slots _).read _ = _
      rw [atIndex]
      simp [read?, pos, blank]
      exact first pos
    exact repeats children blank [] [.key key, .index 0] blank blank rfl
      (by simp only [follow, down, Option.bind_some, back]) (by simp) (fun _ h => h) finite
  · intro zero
    exact row Object.empty (stop a zero)

theorem singleton_witness :
    let blank := some (Value.object (Number := Nat) Object.empty)
    let a := Array.ofItems [blank]
    a.length = 1 ∧ ∀ h : 0 < a.length, a.read ⟨0, h⟩ = blank :=
  ⟨rfl, fun _ => rfl⟩

#print axioms singleton_witness
#print axioms recursive_default

-- A finite prefix of structural descent, not a wave search. Each
-- column advances only through a real first position.
#eval IO.println <| Id.run do
  let blank := some (Value.object (Number := Nat) Object.empty)
  let empty := some (Value.array (Number := Nat) (Array.ofItems []))
  let supplied := some (Value.object (Object.empty.write "children" empty))
  let rule : Interpretation Nat := {allows := fun _ => true, fallback := fun _ => none}
  let visit := fun (row : Option (Value Nat)) (items : List (Option (Value Nat))) =>
    match row with
    | some (.object o) =>
      let value := Lifecycle.start (rule.select [.array]) true
        (some (.array (Array.ofItems items))) (o.read "children")
      (toString (positions value).length, (read? value [.index 0]).join)
    | _ => ("-", none)
  let mut rows := [blank, supplied, blank]
  let mut table := ["| row depth | A | B | C |", "| --- | --- | --- | --- |"]
  for depth in [0, 1, 2, 3] do
    let entries := (rows.zip [[blank], [blank], []]).map fun x => visit x.1 x.2
    table := table ++ ["| " ++ String.intercalate " | "
      (toString depth :: entries.map Prod.fst) ++ " |"]
    rows := entries.map Prod.snd
  return String.intercalate "\n" table

end Wave.Schema.Graph
