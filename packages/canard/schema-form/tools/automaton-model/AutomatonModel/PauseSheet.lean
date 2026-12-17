import AutomatonModel.Engine.Publication
import AutomatonModel.Hard

/-! The pause of hidden places, against an answer sheet that shares no code with the engine.
Written by the verifier, like Contract.lean; the implementer does not edit it. -/

namespace AutomatonModel.PauseSheet
open Engine Hard

def whenShown : Option (List Ref × (List Reading → GateAnswer)) := some ([by_ "on"], fun r => isOn (r.headD none))
def ds : List Declaration := [field "on" .boolean, field "q" .number,
  field "price" .number [derived [by_ "q"] fun r => int (r.headD none) * 2] whenShown,
  field "h" .number [⟨.default, ⟨[], give fun _ => 50⟩⟩] whenShown]

/-- What the form holds: for `price` its value and the `q` it last answered to, absent while it is loaded but never shown.
Without `price` the formula has an answer to give when the place is shown. -/
structure Spec where
  on : Bool := false
  q : Option Int := none
  price : Option (Option Int × Option (Option Int)) := none
  h : Option (Option Int) := none
  deriving BEq, Repr
inductive In where
  | setOn (b : Bool) | setQ (v : Int) | setP (v : Option Int) | setH (v : Option Int)
  | root (on : Option Bool) (q price h : Option Int)
  deriving Repr
def twice (q : Option Int) : Option Int := some (q.getD 0 * 2)
def settleSpec (wasOn : Bool) (s : Spec) (priceGiven hGiven : Option (Option Int)) (whole : Bool) : Spec :=
  if !s.on then
    -- What the same input said to a place that was shown is said before the place hides.
    if whole && wasOn then { s with
      price := priceGiven.map fun v => (v, s.price.bind (·.2))
      h := some (hGiven.getD none) } else s
  else
  let price := match priceGiven with
    | some v => (v, (s.price.bind (·.2)).getD s.q)
    | none => match s.price with
      | none => (twice s.q, s.q)
      | some (v, seen) => if whole && wasOn then (twice s.q, s.q) else (v, seen.getD s.q)
  let price := if price.2 != s.q then (twice s.q, s.q) else price
  let h := match hGiven with
    | some v => v
    | none => match s.h with | none => some 50 | some v => if whole && wasOn then none else v
  { s with price := some (price.1, some price.2), h := some h }
def Spec.next (s : Spec) : In → Spec
  | .setOn b => settleSpec s.on { s with on := b } none none false
  | .setQ v => settleSpec s.on { s with q := some v } none none false
  | .setP v => settleSpec s.on s (some v) none false
  | .setH v => settleSpec s.on s none (some v) false
  | .root o q p h => settleSpec s.on { s with on := o == some true, q } (p.map some) (h.map some) true
def loadSpec (on : Bool) (q p h : Option Int) : Spec :=
  let s : Spec := { on, q, price := p.map fun v => (some v, none), h := h.map some }
  settleSpec false s none none false
def ent (k : String) (v : Option Int) : List (String × Tree) := (v.map fun v => (k, num v)).toList
def lv (v : Option Int) : Tree := .leaf (v.map n)
def In.input : In → Input
  | .setOn b => .write (at_ "on") (bool b)
  | .setQ v => .write (at_ "q") (num v)
  | .setP v => .write (at_ "price") (lv v) | .setH v => .write (at_ "h") (lv v)
  | .root o q p h => .write .root (.obj ((o.map fun b => ("on", bool b)).toList ++ ent "q" q ++ ent "price" p ++ ent "h" h))
def inputs : List In := [.setOn true, .setOn false, .setQ 1, .setQ 2, .setP (some 9), .setP none, .setH (some 7), .setH none,
  .root (some true) (some 1) (some 8) (some 6), .root (some true) (some 1) none none, .root (some false) (some 2) (some 8) (some 6), .root none none none none]
def agree (F : Form) (s : State) (m : Spec) : Bool :=
  let r := show_ F s
  let get k := (r.bind (·.lookup k)).map int'
  get "/price" == (if m.on then m.price.bind (·.1) else none) && get "/h" == (if m.on then m.h.bind id else none) && get "/q" == m.q
where int' : Data → Int | .num i => i | _ => -99
def go (F : Form) : Nat → State → Spec → List In → Nat × List (List In) → Nat × List (List In)
  | 0, _, _, _, acc => acc
  | d + 1, s, m, hist, acc => inputs.foldl (init := acc) fun acc i =>
    let r := step F s i.input
    let m' := m.next i
    let ok := r.outcome == .finished && agree F r.state m'
    let acc := (acc.1 + 1, if ok then acc.2 else (i :: hist).reverse :: acc.2)
    if ok then go F d r.state m' (i :: hist) acc else acc
def loads : List (Bool × Option Int × Option Int × Option Int) := [(true, some 1, none, none), (false, some 1, none, none), (false, some 1, some 30, some 40), (true, some 1, some 30, none)]
/-- Every history of `depth` inputs after each load, with the fields declared in both orders. -/
def agreesTo (depth : Nat) : Bool := [ds, ds.reverse].all fun d => let F := form d; loads.all fun (o, q, p, h) =>
  let s := play F [.load (.obj ([("on", bool o)] ++ ent "q" q ++ ent "price" p ++ ent "h" h))]
  let m := loadSpec o q p h
  agree F s m && (go F depth s m [] (0, [])).2.isEmpty
#guard agreesTo 3

end AutomatonModel.PauseSheet
