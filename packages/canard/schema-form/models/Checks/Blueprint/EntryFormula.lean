import Checks.Blueprint.NewRow

namespace Checks.Blueprint.EntryFormula

open Wave.Algebra Wave.Algebra.Value.Path Wave.StepWave Wave.StepWave.Form
open Checks.Blueprint.RowSelection Checks.Blueprint.NewRow

-- The first observation establishes the subscriptions even when the
-- field already has a reading. No choice of expression changes this.
theorem firstRead {N X I J : Type} {C : Integrated.Channel N}
    [DecidableEq I] [DecidableEq C.Input] (g : Integrated.Plan N X I J C)
    (s : Integrated.Memory N X I J C) (k : String)
    (fresh : s.lastF k = none) (v : Value N)
    (present : Integrated.read g s.shape s.raw k = some v) :
    Integrated.evaluateDerived g s k = none := by
  unfold Integrated.evaluateDerived Integrated.onChange
  rw [fresh,present]
  cases Integrated.seenF g s k <;> simp

open Wave.StepWave.Tree.Protection
open Wave.Algebra.Value.Protection

-- Even a different source cannot override the protected number in a
-- proposal. The claim concerns this combination, before another entry.
theorem protectedNumber {N X I J : Type} {C : Integrated.Channel N}
    (m : Tree.Model N X I J C) (t : Tree.Protection.Frame N X I J C)
    (ks : List String) (k : String) (mem : k ∈ ks) (held : t.1.held k = true)
    (n : N) (atKey : (read? t.1.root (m.addr t.1.shape k)).join = some (.number n))
    (proposal : Tree.Raw N) :
    (read? (Combined.combine m t ks proposal) (m.addr t.1.shape k)).join =
      some (.number n) := by
  let p := m.addr t.1.shape k
  have claim : (read? (Joint.claim m t k) p).join = some (.number n) := by
    have yes : support t.1.root p = true := by simp [support,p,atKey]
    unfold Joint.claim
    dsimp only
    rw [ite_eq_left (by simp [held,show support t.1.root (m.addr t.1.shape k) = true from yes])]
    unfold p
    rw [Joint.at_owner,atKey]
    simp [mix,combine,mask,held]
  have keep := Combined.owner m t ks proposal k mem
  change Keeps (read? (Joint.claim m t k) p).join _ at keep
  rw [claim] at keep
  have eq := keep [] rfl
  unfold Value.Observation.probe at eq
  simp only [read?,Option.join_some,Option.map_some] at eq
  obtain ⟨v,h,label⟩ := Option.map_eq_some_iff.mp eq
  cases v <;> cases label
  exact h

#print axioms firstRead
#print axioms protectedNumber

-- Both flag and seed use the same plain numeric declaration. Only y
-- owns a formula. The source writes a single array and never targets y.
def schema : Schema Nat Site :=
  { graph with properties := fun d =>
    if d == .row then props d ++ [("seed",.flag)] else props d }

def address : String → Tree.Addr
  | "seed" => rowPath 0 ++ [.key "seed"]
  | k => addr k

def incoming (seed : Option Nat) : Value Nat :=
  let o := (Object.empty.write "flag" (some (.number 1))).write "seed" (seed.map Value.number)
  .array (Wave.Algebra.Array.ofItems [some (.object o)])

def form (seed fallback : Option Nat) (derive : Bool) : Example :=
  {program common 1 with
    graph := schema
    fuel := 7
    addr := address
    key := fun p => match p with
      | [.key "rows",.index 0,.key "seed"] => "seed"
      | _ => key p
    fallback := fun _ p => if key p == "y" then fallback.map Value.number else none
    formula := fun d => if derive && d == .y then some () else none
    expr := fun _ _ => ⟨["seed"],fun args => some (args.head?.join.getD 3)⟩
    body := fun _ _ v _ => if v == some 1 then [("/rows",some (incoming seed))] else []
    destination := fun _ _ j => if j == "/rows" then .path schema ["rows"] else .field j
    permits := fun _ _ j => j == "rows" }

def protectedDefault := form (some 9) (some 3) true
def computed := form (some 9) none true
def constant := form (some 9) (some 9) false

-- The optional result distinguishes a skipped evaluation from a
-- successful calculation. Each observed evaluation returns a number.
abbrev Cell := Bool × Option Nat × Bool × Option Nat × Bool
local instance : DecidableEq Cell := inferInstance

def inspect (a : Example) (t : Frame) (past : List String) : Cell :=
  let m := a.attached t.2
  let s := t.1.1
  let eval := Integrated.evaluateDerived (Tree.evaluator m s.shape) (Tree.context m s) "y"
  (Engine.live a t (addr "y"),num (Engine.field a t (addr "y")),s.held "y",eval.join,a.stable t past)

def trace (a : Example) (last : Bool) : Option (List Cell) := do
  let init ← Transition.initial a id (input [])
  let t ← (Engine.boot a 2 id (input [])).join
  let u := NestedEdit.submit (InjectOrder.cmd 1) a t
  let v := a.wave u
  let w := a.wave v
  let first := [inspect a init [],inspect a t (keys a init),inspect a u (keys a t),
    inspect a v (keys a u),inspect a w (keys a v)]
  return if last then first ++ [inspect a (a.wave w) (keys a w)] else first

def outcome (a : Example) : Option View := do
  let t ← (Engine.boot a 2 id (input [])).join
  let u ← (Engine.edit a 3 t (InjectOrder.cmd 1)).join
  return view a u

def off (fixed : Bool) : Cell := (false,none,false,none,fixed)
def initial : List Cell := [off false,off true,off false,off false]
def kept := initial ++ [(true,some 3,true,none,false),(true,some 3,true,none,true)]
def via (n : Nat) := initial ++ [(true,none,false,some n,false),(true,some n,false,none,true)]
def fixed := initial ++ [(true,some 9,true,none,true)]

theorem traces :
    trace protectedDefault true = some kept ∧
    trace computed true = some (via 9) ∧
    trace (form none none true) true = some (via 3) ∧
    trace constant false = some fixed := by
  refine ⟨?_,?_,?_,?_⟩ <;> decide +kernel

theorem settled :
    outcome protectedDefault = some (opened 1 3) ∧
    outcome computed = some (opened 1 9) ∧
    outcome (form none none true) = some (opened 1 3) ∧
    outcome constant = some (opened 1 9) := by
  refine ⟨?_,?_,?_,?_⟩ <;> decide +kernel

#print axioms traces
#print axioms settled

-- The original row needs no new field when the formula only reads flag.
def fromFlag : Example :=
  {program common 1 with
    fallback := fun _ _ => none
    formula := fun d => if d == .y then some () else none
    expr := fun _ _ => ⟨["flag"],fun args => args.head?.join.map (· * 9)⟩
    body := fun _ _ v _ => if v == some 1 then [("/rows",some (rows [1]))] else []}

theorem simple :
    trace fromFlag true = some (via 9) ∧ outcome fromFlag = some (opened 1 9) := by
  constructor <;> decide +kernel

#print axioms simple

def showCell (c : Cell) : String :=
  let (live,v,held,value,done) := c
  let y := if live then (v.map toString).getD "u" else "off"
  s!"{y} | {held} | {(value.map toString).getD "-"} | {done}"

#eval IO.println <| Id.run do
  let labels := ["boot 0","boot 1","merge 0","merge 1","merge 2","merge 3"]
  let right := fixed.map showCell ++ ["- | - | - | -"]
  let cells := kept.zip ((via 9).zip ((via 3).zip right))
  return String.intercalate "\n" ((labels.zip cells).map fun (l,a,b,c,d) =>
    s!"| {l} | {showCell a} | {showCell b} | {showCell c} | {d} |")

end Checks.Blueprint.EntryFormula
