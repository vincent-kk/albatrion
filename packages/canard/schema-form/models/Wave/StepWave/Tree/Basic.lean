import Wave.StepWave.Tree.Writes
import Wave.StepWave.Integrated.Observation
import Wave.Schema.Interpretation.Identity
import Wave.Schema.Graph.Evaluation

namespace Wave.StepWave.Tree

open Wave.Algebra Wave.Algebra.Value.Path Wave.Schema Wave.Schema.Controls
open Wave.StepWave.Integrated

-- A key identifies a field, not its index. A frame supplies addresses
-- after alignment. Permission depends on shape, source and destination.
-- A destination need not be a currently live source.
structure Model (N X I J : Type) (C : Channel N) where
  frame : X → Plan N X I J C
  -- Handler priority is independent of the field traversal used by entry.
  sources : X → List String := fun x => (frame x).keys
  addr : X → String → Addr
  view : X → Raw N → Raw N
  permits : X → String → String → Bool
  locate : X → String → String → Raw N → Option String := fun _ _ j _ => some j
  protect : X → String → Value N → Bool

-- The only stored data is the root. The evaluator's table below is
-- transient, so parent and child readings cannot be edited separately.
structure State (N X I J : Type) (C : Channel N) where
  root : Raw N
  shape : X
  held : String → Bool
  lastF : String → Option (I × List (Option C.Input))
  lastH : String → Option (J × Option C.Input)

variable {N X I J : Type} {C : Channel N}
    (m : Model N X I J C) (s : State N X I J C)

-- The tree view has already applied each field's interpretation.
def evaluator (x : X) : Plan N X I J C :=
  {m.frame x with rule := fun _ _ => Wave.Schema.Interpretation.accept N}

def snapshot (x : X) (root : Raw N) :=
  let view := m.view x root
  Integrated.replace (m.frame x).keys Object.empty fun k => (read? view (m.addr x k)).join

def context : Memory N X I J C :=
  ⟨snapshot m s.shape s.root, s.shape, s.held, s.lastF, s.lastH⟩

def resolve (x : X) (root : Raw N) :=
  let f := evaluator m x
  f.resolve (Integrated.read f x (snapshot m x root))

theorem at_field (x : X) (root : Raw N) (k : String)
    (on : active (m.frame x) x k = true) :
    Integrated.read (evaluator m x) x (snapshot m x root) k =
      (read? (m.view x root) (m.addr x k)).join := by
  have yes : active (evaluator m x) x k = true := on
  rw [Integrated.read, yes, snapshot, replace_at, ite_eq_left (member _ _ _ on)]
  cases (read? (m.view x root) (m.addr x k)).join <;> rfl

-- Only a new occurrence can acquire an original or default. This
-- uses the old tree, not the request made by a calculation.
def grant (y : X) (k : String) : Raw N :=
  if !active (m.frame s.shape) s.shape k && active (m.frame y) y k then
    let rule := (m.frame y).rule y k
    let v := Lifecycle.start rule true ((m.frame y).fallback y k)
      (read? s.root (m.addr y k)).join
    if (Field.read rule v).isSome then v else none
  else none

def enter (y : X) : List (Change N) :=
  (m.frame y).keys.filterMap fun k =>
    (grant m s y k).map (fun v => (m.addr y k, some v))

def carry (y : X) (k : String) :=
  if active (m.frame s.shape) s.shape k then active (m.frame y) y k && s.held k
  else ((grant m s y k).map (m.protect y k)).getD false

def completeAt (view : Raw N) (y : X) : State N X I J C :=
  let f := evaluator m s.shape
  ⟨applyAll view (enter m s y), y, carry m s y, seenF f (context m s), seenH f (context m s)⟩

def complete (view : Raw N) : State N X I J C :=
  completeAt m s view (resolve m s.shape view)

variable [DecidableEq C.Input] [DecidableEq I] [DecidableEq J]

def formulas : List (Change N) :=
  let f := evaluator m s.shape
  f.keys.filterMap fun k =>
    (ask f (context m s) k).map (fun v => (m.addr s.shape k, some (C.put v)))

omit [DecidableEq J] in
theorem formula_has_value (w : Change N) (written : w ∈ formulas m s) :
    ∃ v : C.Input, w.2 = some (C.put v) := by
  obtain ⟨_,_,hit⟩ := List.mem_filterMap.mp written
  obtain ⟨v,_,rfl⟩ := Option.map_eq_some_iff.mp hit
  exact ⟨v,rfl⟩

#print axioms formula_has_value

section
omit [DecidableEq C.Input] [DecidableEq I] [DecidableEq J]

abbrev Entry (N : Type) := String × String × Raw N

-- Retain source identity until the actual destination is known.
def pending (k : String) (es : Wave.Recurrence.Inject.Entries N) : List (Entry N) :=
  es.map fun e => (k,e)

def target (x : X) (v : Raw N) (e : Entry N) : Option (Change N) :=
  (m.locate x e.1 e.2.1 v).bind fun j =>
    if m.permits x e.1 j then some (m.addr x j,e.2.2) else none

-- Only successful writes advance the value used to resolve the next address.
def routed (x : X) (v : Raw N) : List (Entry N) → List (Change N)
  | [] => []
  | e :: es => match target m x v e with
    | none => routed x v es
    | some (p,w) => (p,w) :: routed x (write v p w) es

-- The same proposal can be produced in one pass without storing a trace.
theorem replay (x : X) (v : Raw N) (es : List (Entry N)) :
    applyAll v (routed m x v es) = es.foldl (fun r e =>
      match target m x r e with
      | none => r
      | some (p,w) => write r p w) v := by
  induction es generalizing v with
  | nil => rfl
  | cons e es ih =>
    rw [routed,List.foldl_cons]
    cases target m x v e with
    | none => exact ih _
    | some w => exact ih _

-- Already-bound entries provide a reference for the fixed-address case.
def dispatch (x : X) (k : String) (entries : Wave.Recurrence.Inject.Entries N) :
    List (Change N) :=
  entries.filterMap fun (j,v) => if m.permits x k j then some (m.addr x j,v) else none

theorem bound (x : X) (k : String) (es : Wave.Recurrence.Inject.Entries N)
    (fixed : ∀ j v, m.locate x k j v = some j) (v : Raw N) :
    routed m x v (pending k es) = dispatch m x k es := by
  induction es generalizing v with
  | nil => rfl
  | cons e es ih =>
    obtain ⟨j,w⟩ := e
    cases h : m.permits x k j <;>
      simp [pending,dispatch] at ih <;>
      simp [pending,dispatch,routed,target,fixed,h,ih]

theorem routed_append (x : X) (v : Raw N) (es more : List (Entry N)) :
    routed m x v (es ++ more) = routed m x v es ++
      routed m x (applyAll v (routed m x v es)) more := by
  induction es generalizing v with
  | nil => rfl
  | cons e es ih =>
    rw [List.cons_append,routed,routed]
    cases target m x v e with
    | none => exact ih _
    | some w => exact congrArg (List.cons w) (ih _)

theorem admitted (x : X) (v : Raw N) (es : List (Entry N)) (w : Change N)
    (hit : w ∈ routed m x v es) :
    ∃ e ∈ es, ∃ j, m.permits x e.1 j = true ∧ (m.addr x j,e.2.2) = w := by
  induction es generalizing v with
  | nil => contradiction
  | cons e es ih =>
    have later (u : Raw N) (h : w ∈ routed m x u es) :
        ∃ a ∈ e :: es, ∃ j, m.permits x a.1 j = true ∧ (m.addr x j,a.2.2) = w := by
      obtain ⟨a,mem,r⟩ := ih u h
      exact ⟨a,List.mem_cons_of_mem _ mem,r⟩
    rw [routed] at hit
    split at hit
    · exact later _ hit
    · rename_i p val sent
      rcases List.mem_cons.mp hit with rfl | tail
      · obtain ⟨j,_,ok⟩ := Option.bind_eq_some_iff.mp sent
        split at ok
        · exact ⟨e,by simp,j,by assumption,Option.some.inj ok⟩
        · contradiction
      · exact later _ tail

#print axioms admitted
#print axioms routed_append
#print axioms replay
#print axioms bound
end

def issued (k : String) : List (Entry N) :=
  pending k ((request (evaluator m s.shape) (context m s) k).getD [])

def injections : List (Change N) :=
  routed m s.shape (applyAll s.root (formulas m s)) ((m.sources s.shape).flatMap (issued m s))

#print axioms at_field

end Wave.StepWave.Tree
