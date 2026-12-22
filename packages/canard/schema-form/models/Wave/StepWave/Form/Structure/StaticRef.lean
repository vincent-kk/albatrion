import Wave.Schema.Graph.Pointer
import Wave.StepWave.Form.Structure.Layout

namespace Wave.StepWave.Form.StaticRef

open Wave.Algebra Wave.Algebra.Value.Path
open Wave.StepWave.Tree (Addr)
open Wave.Schema.Graph

variable {N : Type} (doc : Value N) (admit : Addr → Bool)

-- Outer failure is an unsupported or invalid target. A successful
-- inner none means that no further direct reference is present.
def link (p : Addr) : Option (Option Addr) := do
  let node ← (read? (some doc) p).join
  match (Value.fields (some node)).read "$ref" with
  | none => some none
  | some (.string s) => (Pointer.resolve doc admit s).map some
  | _ => none

-- One instance location only. Do not flatten references through
-- properties or items, since those lead to different occurrences.
def chain : Nat → Addr → Option (List Addr)
  | 0, _ => none
  | n+1, p => do
    match ← link doc admit p with
    | none => some [p]
    | some q => (chain n q).map (p :: ·)

theorem skip (n : Nat) (p q : Addr) (edge : link doc admit p = some (some q)) :
    chain doc admit (n+1) p = (chain doc admit n q).map (p :: ·) := by
  simp [chain,edge]

theorem sufficient (n : Nat) (p : Addr) (xs : List Addr)
    (ok : chain doc admit n p = some xs) :
    ∀ m, n ≤ m → chain doc admit m p = some xs := by
  induction n generalizing p xs with
  | zero => contradiction
  | succ n ih =>
    intro m le
    cases m with
    | zero => omega
    | succ m =>
      cases h : link doc admit p with
      | none => simp [chain,h] at ok
      | some next =>
        cases next with
        | none => simpa [chain,h] using ok
        | some q =>
          rw [skip _ _ _ _ _ h] at ok ⊢
          obtain ⟨ys,hit,rfl⟩ := Option.map_eq_some_iff.mp ok
          rw [ih _ _ hit m (by omega)]; rfl

theorem self (p : Addr) (edge : link doc admit p = some (some p)) :
    ∀ n, chain doc admit n p = none := by
  intro n
  induction n with
  | zero => rfl
  | succ n ih => rw [skip _ _ _ _ _ edge,ih]; rfl

-- Retain every owner's own validation scope at the same instance.
theorem joint (p q : Addr) (n : Nat) (xs : List Addr) (test : Addr → Bool)
    (edge : link doc admit p = some (some q)) (ok : chain doc admit n q = some xs) :
    (chain doc admit (n+1) p).map (fun ys => ys.all test) =
      some (test p && xs.all test) := by
  rw [skip _ _ _ _ _ edge,ok]; rfl

#print axioms skip
#print axioms sufficient
#print axioms self
#print axioms joint
end Wave.StepWave.Form.StaticRef
