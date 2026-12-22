import Checks.Schema.Graph.Selection
import Checks.Recurrence.AfterWrite.Overlap
import Checks.Recurrence.Inject.Selection

namespace Checks.Recurrence.AfterWrite.Projected

open Wave.Algebra Wave.Algebra.Value.Path Wave.Schema Wave.Recurrence
open Wave.Schema.Graph Wave.Schema.Declarations

variable {D N I A : Type} [DecidableEq I]
  (sites : List Step → List D)
  (names : ∀ p, ∃ ns : List String, ∀ n, n ∉ ns → sites (p ++ [.key n]) = [])
  (offer : D → Option I)

-- The previous observation is for the same field, after any row
-- transport. An absent previous field has no observation to carry.
theorem derived [DecidableEq A] (base : Interpretation N) (allows : D → Value.Kind → Bool)
    (defaultAt : D → Option (Value N)) (root : Option (Value N)) (p : List Step)
    (stored : Option (Value N)) (before : Bool) (prior : Option (I × A)) (args : I → A) (eval : I × A → Option N) :
    let field := follow (project root sites names) [] p
    let pick := field.bind fun q => ((sites q).filterMap offer).getLast?
    let rule := joint base allows (sites p)
    let proposed := (read? root p).join
    let fallback := ((sites p).filterMap defaultAt).getLast?
    let target := Field.read rule (Lifecycle.update rule before field.isSome fallback stored proposed)
    let last := if before then prior else none
    let request := pick.bind fun i => answer eval last (i, args i) target
    request ≠ none ↔
      read? root p ≠ none ∧
      (∀ a k b, p = a ++ k :: b → sites (a ++ [k]) ≠ []) ∧
      ∃ i, (∃ xs d ys, sites p = xs ++ d :: ys ∧ offer d = some i ∧ ∀ e ∈ ys, offer e = none) ∧
        (if before then prior ≠ some (i, args i) ∧
          (prior ≠ none ∨ Field.read rule proposed = none)
         else Field.read rule proposed = none ∧ Field.read rule fallback = none) := by
  intro field pick rule proposed fallback target last request
  have issued : request ≠ none ↔ ∃ i, pick = some i ∧
      answer eval last (i, args i) target ≠ none := by
    unfold request
    cases pick <;> simp
  rw [issued]
  have choose := selected_iff offer root sites names p
  have fire (i : I) (selected : pick = some i) :
      answer eval last (i, args i) target ≠ none ↔
        (if before then prior ≠ some (i, args i) ∧
          (prior ≠ none ∨ Field.read rule proposed = none)
         else Field.read rule proposed = none ∧ Field.read rule fallback = none) := by
    have live : field.isSome = true := by
      unfold pick at selected
      cases h : field <;> simp [h] at selected ⊢
    unfold target last
    rw [live]
    cases before with
    | false => exact Overlap.entry rule eval fallback proposed (i, args i)
    | true =>
      cases prior with
      | none => cases h : Field.read rule proposed <;> simp [answer, h, Lifecycle.update_active]
      | some old =>
        by_cases same : old = (i, args i) <;> simp [answer, same]
  constructor
  · rintro ⟨i, selected, req⟩
    obtain ⟨slot, path, win⟩ := (choose i).mp selected
    exact ⟨slot, path, i, win, (fire i selected).mp req⟩
  · rintro ⟨slot, path, i, win, req⟩
    have selected := (choose i).mpr ⟨slot, path, win⟩
    exact ⟨i, selected, (fire i selected).mpr req⟩

-- Specialize to the existing numeric sibling model, after defaults.
-- Derive the source activity and the entire root reader from the same
-- sites. No source activity flag is supplied separately.
theorem injection [DecidableEq N] (rule : Interpretation N) (core : Derived.State N)
    (source : String) (prior : Option (I × Option N))
    (body : I → Option N → Inject.RootValue N → Inject.Ordered.Batch N) :
    let root := some (Value.object core.fields)
    let field := follow (project root sites names) [] [.key source]
    let pick := field.bind fun q => ((sites q).filterMap offer).getLast?
    let g : Derived.Schema N := ⟨rule, Object.empty, fun k => !(sites [.key k]).isEmpty⟩
    let read := g.read core.fields
    let call := fun i =>
      let previous := prior.bind fun old => if old.1 = i then some old.2 else none
      let handler : Inject.Schema N := ⟨g, source, body i⟩
      (Inject.fires handler ⟨core, previous⟩, Inject.writes handler ⟨core, previous⟩)
    pick.map call =
      ((sites [.key source]).filterMap offer).getLast?.map fun i =>
        (decide (prior ≠ some (i, read source)),
         if prior = some (i, read source) then Object.empty else body i (read source) read) := by
  intro root field pick g read call
  have chosen : pick = ((sites [.key source]).filterMap offer).getLast? := by
    by_cases live : sites [.key source] = []
    · simp [pick, field, follow, project, live]
    · have reached : field = some [.key source] := by
        apply (projected_path root sites names _ _).mpr
        refine ⟨rfl, by simp [read?], ?_⟩
        rintro (_ | ⟨j, a⟩) k b h
        · simp at h
          simpa [← h.1] using live
        · simp at h
      simp [pick, reached]
  rw [chosen]
  cases ((sites [.key source]).filterMap offer).getLast? with
  | none => rfl
  | some i =>
    have result := Checks.Recurrence.Inject.Selection.selected_call
      (⟨g, source, body i⟩ : Inject.Schema N) core prior i
    exact congrArg some (Prod.ext result.1 result.2)

#print axioms injection
#print axioms derived

end Checks.Recurrence.AfterWrite.Projected
