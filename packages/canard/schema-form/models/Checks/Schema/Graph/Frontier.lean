import Checks.Schema.Graph.Repetition

namespace Wave.Schema.Graph

open Wave.Algebra Wave.Algebra.Value.Path

variable {X Y A : Type}

-- Compare local labels at the old paths only. Check which direct
-- outgoing keys exist as well, including keys that were absent.
-- A change at a deeper path must pass one of these tests.
theorem frontier_iff (left : X → Object Step X) (x : X) (a : X → A)
    (right : Y → Object Step Y) (y : Y) (b : Y → A) :
    (∀ p, (follow left x p).map a = (follow right y p).map b) ↔
    ∀ p u, follow left x p = some u →
      ∃ v, follow right y p = some v ∧ a u = b v ∧ (left u).has = (right v).has := by
  constructor
  · intro same p u old
    have here := same p
    rw [old] at here
    cases h : follow right y p with
    | none => rw [h] at here; contradiction
    | some v =>
      rw [h] at here
      refine ⟨v, rfl, Option.some.inj here, ?_⟩
      funext k
      have edge := same (p ++ [k])
      rw [follow_append, follow_append, old, h] at edge
      have present := congrArg Option.isSome edge
      simpa [follow] using present
  · intro localEq p
    induction p generalizing x y with
    | nil =>
      obtain ⟨v, eq, hit, _⟩ := localEq [] x rfl
      simp [follow] at eq
      subst v
      exact congrArg some hit
    | cons k p ih =>
      obtain ⟨v, eq, _, dom⟩ := localEq [] x rfl
      simp [follow] at eq
      subst v
      rw [follow, follow]
      have same : ((left x).read k).isSome = ((right y).read k).isSome := by simp [dom]
      cases l : (left x).read k <;> cases r : (right y).read k <;>
        simp only [l, r, Option.isSome_none, Option.isSome_some] at same <;> try contradiction
      · rfl
      · apply ih
        intro tail u reached
        have h := localEq (k :: tail) u (by simpa [follow, l] using reached)
        simpa [follow, r] using h

-- The cover may include absent paths and may repeat entries. No
-- list of paths or depth bound for the proposed tree is required.
def compareAt [DecidableEq A] (left : X → Object Step X) (x : X) (a : X → A)
    (right : Y → Object Step Y) (y : Y) (b : Y → A)
    (ls : X → List Step) (rs : Y → List Step) (p : List Step) : Bool :=
  match follow left x p, follow right y p with
  | none, _ => true
  | some _, none => false
  | some u, some v =>
    decide (a u = b v) && (ls u).all (right v).has && (rs v).all (left u).has

theorem scan_iff [DecidableEq A] (left : X → Object Step X) (x : X) (a : X → A)
    (right : Y → Object Step Y) (y : Y) (b : Y → A)
    (ls : X → List Step) (rs : Y → List Step)
    (lkeys : ∀ u k, k ∈ ls u ↔ (left u).has k = true)
    (rkeys : ∀ v k, k ∈ rs v ↔ (right v).has k = true)
    (paths : List (List Step)) (cover : ∀ p, follow left x p ≠ none → p ∈ paths) :
    paths.all (compareAt left x a right y b ls rs) = true ↔
      ∀ p, (follow left x p).map a = (follow right y p).map b := by
  rw [frontier_iff, List.all_eq_true]
  constructor
  · intro all p u h
    have result := all p (cover p (by simp [h]))
    rw [compareAt, h] at result
    cases e : follow right y p with
    | none => rw [e] at result; contradiction
    | some v =>
      simp [e, List.all_eq_true, lkeys, rkeys] at result
      refine ⟨v, rfl, result.1.1, ?_⟩
      funext k
      exact Bool.eq_iff_iff.mpr ⟨result.1.2 k, result.2 k⟩
  · intro same p _
    cases h : follow left x p with
    | none => simp [compareAt, h]
    | some u =>
      obtain ⟨v, e, label, dom⟩ := same p u h
      simp [compareAt, h, e, label, List.all_eq_true, lkeys, rkeys, dom]

theorem finite_after_match (left : X → Object Step X) (x : X) (a : X → A)
    (right : Y → Object Step Y) (y : Y) (b : Y → A)
    (finite : FiniteBelow left x)
    (same : ∀ p, (follow left x p).map a = (follow right y p).map b) :
    FiniteBelow right y := by
  obtain ⟨paths, cover⟩ := finite
  refine ⟨paths, fun p h => cover p ?_⟩
  intro absent
  have eq := same p
  simp [absent] at eq
  exact h (by simpa using eq.symm)

#print axioms finite_after_match
#print axioms compareAt
#print axioms scan_iff
#print axioms frontier_iff

end Wave.Schema.Graph
