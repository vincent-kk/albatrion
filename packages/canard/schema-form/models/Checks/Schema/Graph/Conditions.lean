import Checks.Schema.Declarations.Guards
import Checks.Schema.Activity.Laws

namespace Wave.Schema.Graph

open Wave.Algebra Wave.Algebra.Value.Path Wave.Schema Wave.Schema.Controls
open Checks.Schema.Activity

variable {N D I : Type} (rule : Interpretation N) (g : Gates N)
  (proposed : Fields N) (before : Flags g)
  (parts : Object String (List D)) (applies : D → (String → Option N) → Bool)

-- No new flag is fed back into any guard in this evaluation. Both the
-- field gate and the individual fragment conditions use the same reader.
-- This fragment has a single layer of declared numeric object children.
theorem from_conditions :
    let snapshot := read rule g proposed before
    let after := evaluate rule g proposed before
    let sites := fun p : List Step => match p with
      | [.key k] => if active g after k then
          ((parts.read k).getD []).filter (fun d => applies d snapshot) else []
      | _ => []
    let root := some (Value.object proposed)
    ∃ names : ∀ p, ∃ ns : List String, ∀ n, n ∉ ns → sites (p ++ [.key n]) = [],
      ∀ k,
        let declarations := (parts.read k).getD []
        let reached := follow (project root sites names) [] [.key k]
        let on := match g.read k with
          | none => true
          | some gate => gate.eval (snapshot gate.source)
        (reached = some [.key k] ↔ on = true ∧ ∃ d ∈ declarations, applies d snapshot = true) ∧
        (∀ offer : D → Option I,
          (reached.bind fun p => ((sites p).filterMap offer).getLast?) =
            if on then declarations.foldl (fun acc d =>
              if applies d snapshot then offer d <|> acc else acc) none else none) := by
  intro snapshot after sites root
  have names : ∀ p, ∃ ns : List String, ∀ n, n ∉ ns → sites (p ++ [.key n]) = [] := by
    obtain ⟨ns, outside⟩ := parts.finite
    intro p
    refine ⟨ns, fun n out => ?_⟩
    cases p with
    | nil => simp [sites, Object.read, outside n out]
    | cons k rest => cases k <;> cases rest <;> simp [sites]
  refine ⟨names, ?_⟩
  intro k declarations reached on
  have gate : active g after k = on := by
    unfold on
    cases h : g.read k with
    | some expr => exact evaluate_at rule g proposed before k expr h
    | none =>
      have missing : g.has k = false := by rw [← Object.isSome_read, h]; rfl
      simp [active, missing]
  have child :
      reached = if (sites [.key k]).isEmpty then none else some [Step.key k] := by
    simp [reached, follow, project, root, read?]
  have selected : sites [.key k] =
      if on then declarations.filter (fun d => applies d snapshot) else [] := by
    simp [sites, gate, declarations]
  rw [child, selected]
  constructor
  · cases on <;> simp
  · intro offer
    cases enabled : on with
    | false => simp
    | true =>
      rw [← Declarations.guarded_scan]
      cases h : declarations.filter (fun d => applies d snapshot) <;> simp [selected, enabled, h]

#print axioms from_conditions

end Wave.Schema.Graph
