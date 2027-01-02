import Wave.StepWave.Form.Laws.NestedLaw
import Wave.StepWave.Form.Input.Supply

namespace Wave.StepWave.Form.EntryDefaults

open Wave.Algebra Wave.Algebra.Value.Path Wave.Schema
open Wave.StepWave.Tree (Addr Raw)
open Wave.StepWave.Form.Schema (namesAt depthOf)
open Supply (assemble)

variable {N D : Type} (x : Layout D) (rule : Addr → Interpretation N)
    (own : Addr → Raw N)

-- Carry only the enclosing default down the path. The local default
-- is considered by Supply at the destination, once.
def inherited : Addr → Addr → Raw N → Raw N
  | _, [], d => d
  | p, k :: ks, d =>
    inherited (p ++ [k]) ks (read? (Lifecycle.usable (rule p) (own p <|> d)) [k]).join

theorem append (p q : Addr) (d : Raw N) (j : Step) :
    inherited rule own p (q ++ [j]) d =
      (read? (Lifecycle.usable (rule (p ++ q)) (own (p ++ q) <|> inherited rule own p q d)) [j]).join := by
  induction q generalizing p d with
  | nil => simp [inherited]
  | cons k ks ih => simp [inherited,ih]

-- An unusable enclosing default contributes neither keys nor positions.
theorem rejected (p q : Addr) (d : Raw N) (j : Step)
    (invalid : Field.read (rule (p ++ q)) (own (p ++ q) <|> inherited rule own p q d) = none) :
    inherited rule own p (q ++ [j]) d = none := by
  rw [append]
  rw [Lifecycle.usable,invalid]
  cases j <;> simp [read?,Value.fields,positions,Wave.Algebra.Array.ofObject]

#print axioms rejected

-- Use the depth still available at this address in the selected layout.
def fallback (p : Addr) :=
  assemble x rule own (depthOf x - p.length) p (inherited rule own [] p none) none

theorem coherence (p : Addr) (k : String) (on : (namesAt x p).has k = true)
    (room : p.length < depthOf x)
    (shape : (own p <|> inherited rule own [] p none) = none ∨
      ∃ o, (own p <|> inherited rule own [] p none) = some (.object o))
    (allowed : (rule p).allows .object = true) :
    let q := p ++ [.key k]
    (Value.fields (fallback x rule own p)).read k = fallback x rule own q := by
  intro q
  let n := depthOf x - q.length
  have len : depthOf x - p.length = n+1 := by
    unfold n q
    simp only [List.length_append,List.length_cons,List.length_nil]; omega
  unfold fallback q
  rw [len,append,List.nil_append]
  let d := inherited rule own [] p none
  have valid : Lifecycle.usable (rule p) (own p <|> d) = (own p <|> d) := by
    change (own p <|> d) = none ∨ ∃ o, (own p <|> d) = some (.object o) at shape
    rcases shape with h | ⟨o,h⟩ <;>
      simp [h,Lifecycle.usable,Field.read,Interpretation.apply,Value.kind,allowed]
  rw [valid]
  change (Value.fields (assemble x rule own (n+1) p d none)).read k =
    assemble x rule own n _ ((Value.fields (own p <|> d)).read k) none
  rcases shape with blank | ⟨o,hit⟩
  · change (own p <|> d) = none at blank
    let fields := Lifecycle.startObject (Supply.children x p (assemble x rule own n) none)
      Object.empty Object.empty
    have read : fields.read k = assemble x rule own n (p ++ [.key k]) none none := by
      unfold fields
      rw [Lifecycle.read_startObject]
      simp [Supply.children,Object.read,on,Value.fields,Object.empty]
    rw [blank]
    change (Value.fields (assemble x rule own (n+1) p d none)).read k =
      assemble x rule own n _ none none
    rw [← read]
    have made : assemble x rule own (n+1) p d none =
        if Supply.made x p fields then some (.object fields) else none := by
      simp only [assemble,Supply.layer,blank]
      change (if (rule p).allows .object && true && Supply.made x p fields then _ else none) = _
      rw [allowed,Bool.true_and,Bool.true_and]
      rfl
    rw [made]
    split
    · rfl
    · rename_i no
      cases h : fields.read k with
      | none => rfl
      | some v => exact False.elim (no ((Supply.materialized _ _ _).mpr ⟨k,on,by simp [h]⟩))
  · change (own p <|> d) = some (.object o) at hit
    have selected : Lifecycle.start (rule p) true (own p <|> d) none = some (.object o) := by
      rw [hit, Lifecycle.start_empty]
      simp [Lifecycle.usable,Field.read,Interpretation.apply,Value.kind,allowed]
    have eq := Supply.object_key x rule own p n d none o selected k on allowed
    have no : Supply.retained (rule p) (own p <|> d) none = none := by simp [Supply.retained]
    simp only [no] at eq
    exact eq

-- If the enclosing object is supplied as a whole, revisiting a
-- declared child cannot promote an inherited value over its own default.
theorem replay (p : Addr) (k : String) (on : (namesAt x p).has k = true)
    (room : p.length < depthOf x)
    (shape : (own p <|> inherited rule own [] p none) = none ∨
      ∃ o, (own p <|> inherited rule own [] p none) = some (.object o))
    (allowed : (rule p).allows .object = true) (old : Raw N) :
    let q := p ++ [.key k]
    let d := fallback x rule own
    Lifecycle.update (rule q) false true (d q) old ((Value.fields (d p)).read k) = d q := by
  intro q d
  rw [coherence x rule own p k on room shape allowed]
  change Lifecycle.start (rule q) true (d q) (d q) = d q
  cases d q <;> simp [Lifecycle.start,Lifecycle.usable] <;> split <;> simp_all

#print axioms append
#print axioms coherence
#print axioms replay
end Wave.StepWave.Form.EntryDefaults
