import Wave.StepWave.Form.Input.NestedEdit
import Wave.StepWave.Form.Laws.AfterMove

namespace Wave.StepWave.Form.RowTransition

open Wave.Algebra Wave.Algebra.Value.Path Wave.Schema
open Wave.StepWave.Tree (Addr Raw)
open Wave.StepWave.Activity.Extras (Extras clean read_clean)
open Wave.StepWave.Activity.Extras.Nested (Names Data route)

variable {N : Type} (a : Rows N) (op : Method N) (j : Nat)
    (priorNames : Nat → Names) (now : Names) (rule : Addr → Interpretation N)
    (fallback : Addr → Raw N) (keys : List String) (old : Nat → Data N)

-- The destination layout has already been selected. Use the origin
-- only for the old names, row and history. Relative paths start at the row.
def moved (n : Nat) : Raw N :=
  let raw := (rows a op).items[j]?.join
  match prior a.length op j with
  | none => raw
  | some i => NestedOriginal.assemble (priorNames i) now rule fallback keys n [] raw raw

variable (i : Nat) (live : j < (rows a op).length)
    (source : prior a.length op j = some i)

include live source in
theorem survivor (n : Nat) :
    moved a op j priorNames now rule fallback keys n =
      NestedOriginal.assemble (priorNames i) now rule fallback keys n [] a.items[i]?.join a.items[i]?.join := by
  simp [moved,source,(origin a op j live i source).2]

include live source in
theorem child (ks : List String) (n : Nat) (o : Extras N) (k : String)
    (access : NestedPath.objects rule [] ks)
    (path : route (priorNames i) [] (ks.map Step.key))
    (obj : lookup a i (ks.map Step.key) = some (.object o)) :
    let p := ks.map Step.key
    let q := p ++ [.key k]
    let was := (priorNames i p).has k
    let on := (now p).has k
    let raw := lookup a i q
    let selected := Lifecycle.update (rule q) was on (fallback q) raw raw
    let result := moved a op j priorNames now rule fallback keys (n+1+p.length)
    (read? result q).join =
      if was || on then NestedOriginal.assemble (priorNames i) now rule fallback keys n q raw selected
      else raw := by
  intro p q was on raw selected result
  unfold result
  rw [survivor _ _ _ _ _ _ _ _ _ live source]
  have h := NestedPath.at_key (priorNames i) now rule fallback keys ks a.items[i]?.join
    a.items[i]?.join n o access path obj k
  have eq : lookup a i q = o.read k := by
    unfold lookup q
    rw [read_join_append]
    change (read? (lookup a i p) _).join = _
    rw [obj];rfl
  have same : o.read k = raw := eq.symm
  rw [same] at h
  exact h

include source in
theorem collision (p : Addr) (k : String) (fresh : Data N) :
    (clean (Ownership.move a op j old fresh p) (now p)).read k =
      if (now p).has k then none else (old i p).read k := by
  simp [Ownership.move,source,read_clean]

theorem fresh (atNew : prior a.length op j = none)
    (liveNow : j < (rows a op).length) (freshData : Data N) :
    (rows a op).items[j]? = some (inserted op) ∧
    Ownership.move a op j old freshData = freshData := by
  exact ⟨by simpa [atNew] using transport a op j liveNow,
    Ownership.no_leak _ _ _ atNew _ _⟩

#print axioms survivor
#print axioms child
#print axioms collision
#print axioms fresh
end Wave.StepWave.Form.RowTransition
