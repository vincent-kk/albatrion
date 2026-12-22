import Checks.Recurrence.Integrated.Settlement
import Checks.Schema.Field

namespace Checks.Blueprint.DerivedAbsence

open Wave.Algebra Wave.Schema.Controls Wave.Recurrence Wave.StepWave.Integrated

-- A flat, fixed, numeric form. A missing operand gives a missing product.
def form : Spec Nat Unit Unit Empty where
  keys := ["source", "factor", "x", "y"]
  initialRule _ := Checks.Schema.Field.numeric
  resolve _ := ()
  rule _ _ := Checks.Schema.Field.numeric
  live _ _ := true
  fallback _ _ := none
  formula _ k := if k = "source" then none else some ()
  expr k _ :=
    if k = "x" then ⟨["y", "factor"], fun args => do
      let y ← args.head?.join
      let factor ← args[1]?.join
      return y * factor⟩
    else ⟨[if k = "y" then "x" else "source"], fun args => args.head?.join⟩
  handler _ _ := none
  body _ j := nomatch j

abbrev Frame := State Nat Unit Unit Empty

structure Row where
  source : Option Nat
  factor : Option Nat
  x : Option Nat
  y : Option Nat
  deriving DecidableEq

def fields (r : Row) : Fields Nat :=
  (((Object.empty.write "source" (r.source.map Value.number)).write "factor" (r.factor.map Value.number)).write
    "x" (r.x.map Value.number)).write "y" (r.y.map Value.number)

def start : Row := ⟨some 1, some 1, some 0, some 0⟩
def missingY : Row := ⟨some 1, some 1, some 1, none⟩
def missingSource : Row := ⟨none, some 1, some 1, some 2⟩

-- B uses the shared wave. A replays the earlier clear-on-absence policy.
def advance (clear : Bool) (s : Frame) : Frame :=
  if !clear then wave form s else
    finish form s (form.keys.foldl (fun fs k =>
      match evaluateDerived form s k with
      | some n => fs.write k (n.map Value.number)
      | _ => fs) s.raw)

def loaded := initial form (fields start)
def prior := wave form loaded

theorem initialized :
    advance true loaded = prior ∧ wave form prior = prior ∧ advance true prior = prior := by
  have ok := next_valid form loaded
  exact ⟨rfl, (test form prior ok).mp rfl, (test form prior ok).mp rfl⟩

-- All four keys stay active after the overwrite. One preceding row
-- supplies all three observations. No protection or handler survives.
def plain (r : Row) : Frame :=
  ⟨fields r, (), fun _ => false, fun _ => none, fun _ => none⟩

def frame (old now : Row) : Frame :=
  { plain now with lastF := seenF form (plain old) }

private theorem outsideRow (r : Row) (k : String) (out : k ∉ form.keys) :
    (fields r).read k = none := by
  simp [form] at out
  simp [fields, Object.read_write_at, out.1, out.2.1, out.2.2.1, out.2.2.2]

theorem reachable (r : Row) : edit form prior (fields r) = frame start r := by
  have eq : (edit form prior (fields r)).raw = fields r := by
    apply Object.ext
    intro k
    unfold edit external
    rw [replace_at]
    split
    · rename_i h
      simp [active,h]
      rfl
    · rfl
  have held : (edit form prior (fields r)).held = fun _ => false := by
    funext k
    change (!active form () k && (Wave.StepWave.Integrated.read form () (edit form prior (fields r)).raw k).isSome) = false
    cases h : active form () k with
    | true => rfl
    | false => rw [off _ _ _ _ h]; rfl
  have obs : prior.lastF = seenF form (plain start) := by
    funext k
    by_cases h : k ∈ form.keys
    · simp [form] at h
      rcases h with rfl | rfl | rfl | rfl <;> rfl
    · exact ((outside form loaded k h).1).trans (outside form (plain start) k h).1.symm
  have no : prior.lastH = fun _ => none := by
    funext k
    change seenH form loaded k = none
    unfold seenH handler
    split <;> rfl
  change Memory.mk (edit form prior (fields r)).raw () (edit form prior (fields r)).held prior.lastF prior.lastH = _
  rw [eq,held,obs,no]
  rfl

-- Test each edge once against the original full frame, not a nested trace.
private theorem edge (clear : Bool) (a b c : Row)
    (values : form.keys.map (advance clear (frame a b)).raw.read = form.keys.map (fields c).read) :
    advance clear (frame a b) = frame b c := by
  have eq : (advance clear (frame a b)).raw = fields c := by
    apply Object.ext
    intro k
    by_cases h : k ∈ form.keys
    · exact List.map_eq_map_iff.mp values k h
    rw [outsideRow c k h]
    cases clear <;> simp only [advance, Bool.not_false, Bool.not_true, Bool.false_eq_true, ite_false, ite_true, wave, finish,
      replace_at, ite_eq_right h]
    all_goals exact outsideRow b k h
  have held : (advance clear (frame a b)).held = fun _ => false := by
    funext k
    cases clear <;> simp only [advance, Bool.not_false, Bool.not_true, Bool.false_eq_true, ite_false, ite_true, wave, finish] <;>
      change (active form () k && (if active form () k then false else _)) = false <;>
      cases (active form () k) <;> rfl
  have no : seenH form (frame a b) = fun _ => none := by
    funext k
    unfold seenH handler
    split <;> rfl
  have hist : (advance clear (frame a b)).lastH = seenH form (frame a b) := by cases clear <;> rfl
  have obs : (advance clear (frame a b)).lastF = seenF form (plain b) := by cases clear <;> rfl
  generalize ht : advance clear (frame a b) = t at *
  cases t
  simp only [Memory.mk.injEq,frame,plain] at *
  exact ⟨eq,trivial,held,obs,hist.trans no⟩

def trace (clear : Bool) (r : Row) : Nat → Frame
  | 0 => edit form prior (fields r)
  | n+1 => advance clear (trace clear r n)

private theorem alternating (clear : Bool) (r u : Row)
    (first : advance clear (frame start r) = frame r u)
    (second : advance clear (frame r u) = frame u r)
    (again : advance clear (frame u r) = frame r u)
    (different : r.x ≠ u.x) :
    let t := trace clear r
    Settlement.Diverges t ∧ ∀ n, t (1+n+2) = t (1+n) := by
  let t := trace clear r
  have a : t 1 = frame r u := by
    rw [show t 1 = advance clear (edit form prior (fields r)) from rfl, reachable,first]
  have b : t 2 = frame u r := by rw [show t 2 = advance clear (t 1) from rfl,a,second]
  have periodic (n : Nat) : t (1+n+2) = t (1+n) := by
    induction n with
    | zero => change advance clear (t 2) = t 1; rw [a,b,again]
    | succ n ih => exact congrArg (advance clear) ih
  have moves : t 2 ≠ t 1 := by
    rw [a,b]
    intro eq
    have x := congrArg (fun s => s.raw.read "x") eq
    simp [frame,plain,fields,Object.read_write_at] at x
    cases h : r.x <;> cases e : u.x <;> simp [h,e] at x different <;> contradiction
  exact ⟨Settlement.oscillation t (advance clear) (fun _ => rfl) (by decide : 0 < 2)
    periodic moves, periodic⟩

theorem clearCycles :
    let t := trace true missingY
    Settlement.Diverges t ∧ ∀ n, t (1+n+2) = t (1+n) := by
  apply alternating true missingY ⟨some 1,some 1,none,some 1⟩
  all_goals first | decide | exact edge _ _ _ _ rfl

theorem skipCycles :
    let t := trace false missingSource
    Settlement.Diverges t ∧ ∀ n, t (1+n+2) = t (1+n) := by
  apply alternating false missingSource ⟨none,some 1,some 2,some 1⟩
  all_goals first | decide | exact edge _ _ _ _ rfl

theorem skipSettles : trace false missingY 3 = trace false missingY 2 := by
  let u : Row := ⟨some 1,some 1,some 1,some 1⟩
  have a : advance false (frame start missingY) = frame missingY u := edge _ _ _ _ rfl
  have b : advance false (frame missingY u) = frame u u := edge _ _ _ _ rfl
  simp only [trace,reachable,a,b]
  exact edge _ _ _ _ rfl

theorem clearSettles : trace true missingSource 5 = trace true missingSource 4 := by
  let u : Row := ⟨none,none,some 2,some 1⟩
  let v : Row := ⟨none,none,none,some 2⟩
  let w : Row := ⟨none,none,none,none⟩
  have a : advance true (frame start missingSource) = frame missingSource u := edge _ _ _ _ rfl
  have b : advance true (frame missingSource u) = frame u v := edge _ _ _ _ rfl
  have c : advance true (frame u v) = frame v w := edge _ _ _ _ rfl
  have d : advance true (frame v w) = frame w w := edge _ _ _ _ rfl
  simp only [trace,reachable,a,b,c,d]
  exact edge _ _ _ _ rfl

#print axioms initialized
#print axioms reachable
#print axioms clearCycles
#print axioms skipCycles
#print axioms skipSettles
#print axioms clearSettles

-- Materialize the four raw bindings for printing. Otherwise a lookup
-- through the function-based objects re-evaluates earlier waves.
private def materialize (s : Frame) : Frame :=
  { s with raw := form.keys.foldl (fun fs k => fs.write k (s.raw.read k)) Object.empty }

theorem printed (s : Frame) (outsideKeys : ∀ k ∉ form.keys, s.raw.read k = none) :
    materialize s = s := by
  have same : (materialize s).raw = s.raw := by
    apply Object.ext
    intro k
    by_cases h : k ∈ form.keys
    · simp [form] at h
      rcases h with rfl | rfl | rfl | rfl <;> simp [materialize,form,Object.read_write_at]
    · have empty := outsideKeys k h
      simp [form] at h
      simp [materialize,form,Object.read_write_at,h.1,h.2.1,h.2.2.1,h.2.2.2,empty]
  change Memory.mk (materialize s).raw s.shape s.held s.lastF s.lastH = s
  rw [same]

#print axioms printed

-- Print only finite prefixes. Each cell shows the current readings and
-- the applied requests for factor, x and y. A dash means no write.
private def cell (clear : Bool) (s : Frame) : String :=
  let showValue := fun (v : Option Nat) => (v.map toString).getD "u"
  let keys := ["factor", "x", "y"]
  let write := fun k => match evaluateDerived form s k with
    | none => "-"
    | some none => if clear then "u" else "-"
    | some v => showValue v
  String.intercalate "," (keys.map fun k => showValue (number form s k)) ++ " | " ++
    String.intercalate "," (keys.map write)

#eval IO.println <| Id.run do
  let mut lines := ["| input | wave | A read | A write | B read | B write |",
    "| --- | --- | --- | --- | --- | --- |"]
  for (label, r, count) in [("initial", start, 2), ("omit y", missingY, 4),
                            ("omit source", missingSource, 5)] do
    let mut a := materialize (if r = start then loaded else edit form prior (fields r))
    let mut b := a
    for i in [:count] do
      let right := if r = missingY && i > 2 then " | " else cell false b
      lines := lines ++ ["| " ++ label ++ " | " ++ toString i ++ " | " ++
        cell true a ++ " | " ++ right ++ " |"]
      if i + 1 < count then
        a := materialize (advance true a)
        if r ≠ missingY || i < 2 then b := materialize (advance false b)
  return String.intercalate "\n" lines

end Checks.Blueprint.DerivedAbsence
