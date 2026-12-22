import Checks.Schema.Graph.Evaluation
import Wave.Schema.Graph.ReadBound
import Checks.Recurrence.Tree.Settlement
import Checks.Schema.Graph.RowLookup

namespace Wave.StepWave.Tree

open Wave.Algebra Wave.Algebra.Value.Path Wave.Schema
open Wave.Schema.Graph Wave.Schema.Graph.Evaluation Wave.StepWave.Integrated

-- The shape contains the active declaration list at each occurrence.
-- The finite enumeration and interpretation are supplied by the caller.
structure Graph (N D I J : Type) (C : Channel N) where
  input : Input N D
  plans : Shape D → Plan N (Shape D) I J C
  formula : D → Option I
  handler : D → Option J
  rule : Shape D → Addr → Interpretation N
  depth : Shape D → Nat
  permits : Shape D → String → String → Bool
  protect : Shape D → String → Value N → Bool

variable {N D I J : Type} {C : Channel N}
    (a : Graph N D I J C) (x : Shape D) (raw : Raw N)

def visible (x : Shape D) (p : Addr) := (x p).isSome

def Graph.model : Model N (Shape D) I J C where
  frame y := {Evaluation.connect a.input (a.plans y) a.formula a.handler with
    rule := fun z k => a.rule z (a.input.addr k)}
  addr _ := a.input.addr
  view y value := Reading.compose (a.rule y) (visible y) [] value (a.depth y)
  permits := a.permits
  protect := a.protect

theorem cut (off : ∀ p : Addr, p.length = a.depth x → x p = none) (extra : Nat) :
    Reading.compose (a.rule x) (visible x) [] raw (a.depth x + extra) =
      a.model.view x raw := by
  apply Reading.cut
  intro q h
  simp [visible, off q h]

-- The view of a declared field agrees with reading its subtree
-- in isolation after descending through all enclosing interpretations.
theorem local_read (k : String) (n : Nat)
    (live : active (a.model.frame x) x k = true)
    (length : a.depth x = n + (a.input.addr k).length) :
    Integrated.read (evaluator a.model x) x (snapshot a.model x raw) k =
    Reading.compose (a.rule x) (visible x) (a.input.addr k)
      (Reading.inputAt (a.rule x) (visible x) [] raw (a.input.addr k)) n := by
  rw [at_field _ _ _ _ live]
  change (read? (Reading.compose (a.rule x) (visible x) [] raw (a.depth x)) (a.input.addr k)).join = _
  rw [length, Reading.lookup, List.nil_append]

-- After removal, the old row is read under the destination's
-- interpretation, at any nesting depth below the array.
theorem moved (k : String) (p q : Addr) (n : Nat)
    (rows : Wave.Algebra.Array (Value N)) (j : Fin rows.length) (i : Nat) (before : i < j.val)
    (loc : a.input.addr k = p ++ .index (j.val - 1) :: q)
    (live : active (a.model.frame x) x k = true)
    (on : visible x p = true) (allowed : (a.rule x p).allows .array = true)
    (atArray : Reading.inputAt (a.rule x) (visible x) [] raw p = some (.array (rows.remove i)))
    (depth : a.depth x = n + 1 + p.length) :
    Integrated.read (evaluator a.model x) x (snapshot a.model x raw) k =
    (read? (Reading.compose (a.rule x) (visible x) (p ++ [.index (j.val-1)])
      rows.items[j.val]?.join n) q).join := by
  rw [at_field _ _ _ _ live]
  change (read? (Reading.compose (a.rule x) (visible x) [] raw (a.depth x)) (a.input.addr k)).join = _
  rw [loc, read_join_append, depth, Reading.lookup, List.nil_append, atArray]
  exact ((Reading.two_paths (a.rule x) (visible x) p on allowed rows j n q).1 i before).1

variable [DecidableEq C.Input] [DecidableEq I] [DecidableEq J]
    (s : Tree.State N (Shape D) I J C)

theorem selection (k : String) (i : I) (j : J) :
    let m := a.model
    let proposal := applyAll s.root (formulas m s ++ injections m s)
    let restored := restore s.root (marks m s) proposal
    let old := evaluator m s.shape
    let values := Integrated.read old s.shape (snapshot m s.shape restored)
    let y := (step m s).shape
    let f := evaluator m y
    y = Evaluation.resolve a.input values ∧
    (active f y k = true ↔ k ∈ (a.plans y).keys ∧ present a.input values (a.input.addr k)) ∧
    (Integrated.formula f y k = some i ↔ k ∈ (a.plans y).keys ∧
      winner a.input values a.formula (a.input.addr k) i) ∧
    (Integrated.handler f y k = some j ↔ k ∈ (a.plans y).keys ∧
      winner a.input values a.handler (a.input.addr k) j) := by
  intro m proposal restored old values y f
  exact ⟨rfl, Evaluation.live a.input values (a.plans y) a.formula a.handler k,
    Evaluation.bindings a.input values (a.plans y) a.formula a.handler k i j⟩

theorem scan [DecidableEq D] (old : String → Raw N)
    (initial : s.shape = Evaluation.resolve a.input old)
    (ks : List String) (paths : List Addr) (ls rs : Addr → List Step)
    (cover : ∀ p, follow (edges a.input old) [] p ≠ none → p ∈ paths)
    (children : ∀ u k, k ∈ ls u ↔ (edges a.input old u).has k = true)
    (valid : aligned a.model s)
    (past : ∀ k, k ∉ ks → s.lastF k = none ∧ s.lastH k = none) :
    let m := a.model
    let f := evaluator m s.shape
    let t := context m s
    let now := Integrated.read f s.shape t.raw
    let check := paths.all (compareAt (edges a.input old) [] (labels a.input old)
      (edges a.input now) [] (labels a.input now) ls rs)
    (∀ u k, k ∈ rs u ↔ (edges a.input now u).has k = true) →
    ((check && (f.keys ++ ks).all fun k =>
      decide (seenF f t k = s.lastF k ∧ seenH f t k = s.lastH k)) = true ↔
        step m s = s) := by
  intro m f t now check right
  apply Tree.test m s valid ks past check
  change check = true ↔ Evaluation.resolve a.input now = s.shape
  conv => rhs; rw [initial, eq_comm, funext_iff]
  exact scan_iff (edges a.input old) [] (labels a.input old)
    (edges a.input now) [] (labels a.input now) ls rs children right paths cover

#print axioms cut
#print axioms local_read
#print axioms moved
#print axioms selection
#print axioms scan

end Wave.StepWave.Tree
