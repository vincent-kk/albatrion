import Wave.Schema.Graph.Evaluation
import Checks.Schema.Graph.Nested
import Checks.Schema.Graph.Frontier
import Checks.Recurrence.Integrated.Changing.Settlement

open Wave.StepWave

namespace Wave.Schema.Graph.Evaluation

open Wave.Algebra Wave.Algebra.Value.Path Wave.Schema
open Wave.StepWave.Integrated

variable {D N I J : Type} {C : Channel N}

-- Candidates have already been resolved at each occurrence. The reader
-- supplies both the positions and the views of the condition sources.
structure Input (N D : Type) where
  parts : List Step → List D
  names : ∀ p, ∃ ns : List String, ∀ n, n ∉ ns → parts (p ++ [.key n]) = []
  sources : List Step → D → List (List Step)
  test : D → List (Option (Value N)) → Bool
  root : (String → Option (Value N)) → Option (Value N)
  view : (String → Option (Value N)) → List Step → Option (Value N)
  addr : String → List Step

variable (a : Input N D) (snapshot : String → Option (Value N))

def resolve : Shape D :=
  let ok := Nested.eligible a.sources a.test (a.view snapshot)
  let sites := fun p => (a.parts p).filter (ok p)
  let tree := project (a.root snapshot) sites (Nested.support a.parts ok a.names)
  fun p => (follow tree [] p).map sites

def present (p : List Step) : Prop :=
  read? (a.root snapshot) p ≠ none ∧ ∀ u k v, p = u ++ k :: v →
    ∃ d ∈ a.parts (u ++ [k]), Nested.eligible a.sources a.test
      (a.view snapshot) (u ++ [k]) d = true

theorem reachable (p : List Step) :
    (resolve a snapshot p).isSome = true ↔ present a snapshot p := by
  let ok := Nested.eligible a.sources a.test (a.view snapshot)
  let sites := fun p => (a.parts p).filter (ok p)
  let tree := project (a.root snapshot) sites (Nested.support a.parts ok a.names)
  have path : follow tree [] p = some p ↔ present a snapshot p :=
    Nested.at_path a.parts a.names a.sources a.test (a.root snapshot) (a.view snapshot) p
  change ((follow tree [] p).map sites).isSome = true ↔ _
  rw [Option.isSome_map, Option.isSome_iff_exists]
  constructor
  · rintro ⟨q, h⟩
    have eq := ((projected_path _ sites (Nested.support a.parts ok a.names) p q).mp h).1
    subst q
    exact path.mp h
  · exact fun h => ⟨p, path.mpr h⟩

def winner {T : Type} (offer : D → Option T) (p : List Step) (i : T) : Prop :=
  let ok := Nested.eligible a.sources a.test (a.view snapshot)
  present a snapshot p ∧ ∃ xs d ys, a.parts p = xs ++ d :: ys ∧
    ok p d = true ∧ offer d = some i ∧ ∀ e ∈ ys, ok p e = true → offer e = none

theorem selected {T : Type} (offer : D → Option T) (p : List Step) (i : T) :
    pick offer (resolve a snapshot) p = some i ↔ winner a snapshot offer p i := by
  unfold pick resolve
  simp only [Option.bind_map]
  exact Nested.keyword a.parts a.names a.sources a.test (a.root snapshot) (a.view snapshot) p offer i

variable (b : Plan N (Shape D) I J C) (f : D → Option I) (h : D → Option J)

-- Interpretation and fallback remain parameters of the effective schema.
def connect : Plan N (Shape D) I J C :=
  {b with
    resolve := resolve a
    live := fun x k => (x (a.addr k)).isSome
    formula := fun x k => pick f x (a.addr k)
    handler := fun x k => pick h x (a.addr k)}

theorem live (k : String) :
    active (connect a b f h) (resolve a snapshot) k = true ↔
      k ∈ b.keys ∧ present a snapshot (a.addr k) := by
  by_cases mem : k ∈ b.keys <;> simp [active, connect, mem, reachable]

theorem bindings (k : String) (i : I) (j : J) :
    let g := connect a b f h
    let x := g.resolve snapshot
    (formula g x k = some i ↔ k ∈ b.keys ∧ winner a snapshot f (a.addr k) i) ∧
    (handler g x k = some j ↔ k ∈ b.keys ∧ winner a snapshot h (a.addr k) j) := by
  intro g x
  have on : active g x k = true ↔ k ∈ b.keys ∧ present a snapshot (a.addr k) :=
    live a snapshot b f h k
  by_cases hit : active g x k = true
  · simp only [formula, handler, ite_eq_left hit, (on.mp hit).1, true_and]
    exact ⟨selected a snapshot f _ _, selected a snapshot h _ _⟩
  · simp only [formula, handler, ite_eq_right hit, reduceCtorEq, false_iff]
    exact ⟨fun z => hit (on.mpr ⟨z.1, z.2.1⟩), fun z => hit (on.mpr ⟨z.1, z.2.1⟩)⟩

theorem initialization (input : Controls.Fields N) :
    let g := connect a b f h
    let first := fun k => Lifecycle.observe (b.initialRule k) (decide (k ∈ b.keys)) (input.read k)
    (initial g input).shape = resolve a first := by rfl

-- Every frame may have a different finite set of candidate keys. The
-- choice of the next frame uses the protected pre-transition reading.
theorem next [DecidableEq C.Input] [DecidableEq I] [DecidableEq J]
    (frames : Shape D → Plan N (Shape D) I J C) (s : Memory N (Shape D) I J C)
    (k : String) (i : I) (j : J) :
    let plans := fun x => connect a (frames x) f h
    let g := plans s.shape
    let view := read g s.shape (Checks.Recurrence.AfterWrite.restore s.raw s.held (proposal g s))
    let y := (Changing.step plans s).shape
    y = resolve a view ∧
    (active (plans y) y k = true ↔ k ∈ (frames y).keys ∧ present a view (a.addr k)) ∧
    (formula (plans y) y k = some i ↔ k ∈ (frames y).keys ∧ winner a view f (a.addr k) i) ∧
    (handler (plans y) y k = some j ↔ k ∈ (frames y).keys ∧ winner a view h (a.addr k) j) := by
  intro plans g view y
  exact ⟨rfl, live a view (frames y) f h k, bindings a view (frames y) f h k i j⟩

def labels (p : List Step) :=
  (a.parts p).filter (Nested.eligible a.sources a.test (a.view snapshot) p)

def edges := project (a.root snapshot) (labels a snapshot)
  (Nested.support _ _ a.names)

-- Use just the incoming path cover. No equality instance on Shape
-- and no enumeration of all paths in the newly projected structure.
theorem fixed_scan [DecidableEq D] [DecidableEq C.Input] [DecidableEq I] [DecidableEq J]
    (frames : Shape D → Plan N (Shape D) I J C) (s : Memory N (Shape D) I J C)
    (ks : List String) (paths : List (List Step)) (ls rs : List Step → List Step)
    (old : s.shape = resolve a snapshot)
    (cover : ∀ p, follow (edges a snapshot) [] p ≠ none → p ∈ paths)
    (lkeys : ∀ u k, k ∈ ls u ↔ (edges a snapshot u).has k = true) :
    let plans := fun x => connect a (frames x) f h
    let g := plans s.shape
    let now := read g s.shape s.raw
    let scan := paths.all (compareAt (edges a snapshot) [] (labels a snapshot)
      (edges a now) [] (labels a now) ls rs)
    Changing.covered plans s ks →
    (∀ u k, k ∈ rs u ↔ (edges a now u).has k = true) →
    ((scan && (g.keys ++ ks).all fun k =>
      decide (seenF g s k = s.lastF k ∧ seenH g s k = s.lastH k)) = true ↔
      Changing.step plans s = s) := by
  intro plans g now scan ok rkeys
  apply Changing.test plans s ks ok scan
  change scan = true ↔ resolve a now = s.shape
  conv => rhs; rw [old, eq_comm, funext_iff]
  exact scan_iff (edges a snapshot) [] (labels a snapshot) (edges a now) []
    (labels a now) ls rs lkeys rkeys paths cover

#print axioms fixed_scan
#print axioms initialization
#print axioms next
#print axioms reachable
#print axioms selected
#print axioms live
#print axioms bindings

end Wave.Schema.Graph.Evaluation
