import Checks.Blueprint.InjectOrder
import Wave.Algebra.Array.Methods.Basic

namespace Checks.Blueprint.RowSelection

open Wave.Algebra Wave.Algebra.Value.Path Wave.StepWave Wave.StepWave.Form
open Wave.StepWave.Tree (Raw Addr)

-- The table already holds the expansion of an occurrence. The fallback
-- is irrelevant on every path reached during structural evaluation.
theorem reuse {N D : Type} (g : Schema N D) (r : Raw N) (fuel : Nat)
    (done : (g.table r fuel).isSome = true) (p : Addr)
    (reached : g.shape r p = some (g.sites r p)) (other : List D) (s : Step) :
    g.targets ((Schema.atSite (g.table r fuel) p).getD other) s =
      g.targets (g.sites r p) s := by
  rw [Schema.exact_table _ _ _ done, reached]
  rfl

inductive Site where
  | root | source | rows | row | flag | extra | y
  deriving DecidableEq

def props : Site → List (String × Site)
  | .root => [("source",.source),("rows",.rows)]
  | .row => [("flag",.flag)]
  | .extra => [("y",.y)]
  | _ => []

def parts : Site → Fragments.Part Unit Site
  | .row => .allOf [.site .row,.cond () (.site .extra) (.allOf [])]
  | d => .site d

def rowPath (i : Nat) : Addr := [.key "rows",.index i]

def graph : Schema Nat Site :=
  Fragments.graph [.root] props (fun d _ => if d = .rows then [.row] else []) parts
    (fun r p _ => (Engine.numeric Nat).take (read? r (p ++ [.key "flag"])).join == some 1)
    (fun _ _ _ => true)

-- Only items carries a conditional in this schema. The original .row
-- declaration supplies flag without requiring a verdict about y.
def frozen (x : Layout Site) (missing : List Site) : Schema Nat Site :=
  {graph with items := fun d i => if d = .rows then
      (Schema.atSite x (rowPath i)).getD missing else []}

def allows (d : Site) (k : Value.Kind) : Bool :=
  match d with
  | .root | .row | .extra => decide (k = .object)
  | .rows => decide (k = .array)
  | _ => decide (k = .number)

def rows (flags : List Nat) : Value Nat :=
  .array (Wave.Algebra.Array.ofItems (flags.map fun n =>
    some (.object (Object.empty.write "flag" (some (.number n))))))

def input (flags : List Nat) : Raw Nat :=
  some (.object ((Object.empty.write "source" (some (.number 0))).write "rows" (some (rows flags))))

def route (g : Schema Nat Site) (v : Raw Nat) (i : Nat) (k : String) :=
  Route.bindPath g allows g.roots v ["rows",toString i,k]

local instance : DecidableEq Step := Schema.eqStep

-- The same declaration is expanded at two distinct addresses. Change
-- both flags in the proposal. Neither choice follows the new flag.
theorem separate :
    let x := graph.table (input [1,0]) 9
    let g := frozen x [.row]
    let v := input [0,1]
    Schema.atSite x (rowPath 0) = some [.row,.extra] ∧
    Schema.atSite x (rowPath 1) = some [.row] ∧
    route g v 0 "y" = some (rowPath 0 ++ [.key "y"]) ∧
    route g v 1 "y" = none ∧ route graph v 0 "y" = none ∧
    route g v 2 "flag" = some (rowPath 2 ++ [.key "flag"]) := by decide +kernel

-- No uniform choice of row declarations can recover both sets of keys.
theorem noSharedRow (ds : List Site) :
    let x := graph.table (input [1,0]) 9
    ¬ ∀ i : Nat, i < 2 → graph.targets ds (.key "y") =
        graph.targets ((Schema.atSite x (rowPath i)).getD []) (.key "y") := by
  intro x h
  have eq : [Site.y] = [] := (h 0 (by decide)).symm.trans (h 1 (by decide))
  contradiction

#print axioms reuse
#print axioms separate
#print axioms noSharedRow

-- After the prefix has selected the same declarations, the last
-- coordinate on an object cannot depend on any of its members.
theorem lastKey {N D : Type} (g : Schema N D) (accept : D → Value.Kind → Bool)
    (ds : List D) (a b : Object String (Value N)) (k : String) :
    Route.bindPath g accept ds (some (.object a)) [k] =
      Route.bindPath g accept ds (some (.object b)) [k] := by
  have same : Route.coordinate accept ds (some (.object a) : Raw N) k =
      Route.coordinate accept ds (some (.object b) : Raw N) k := rfl
  simp only [Route.bindPath, same]

-- On an absent occurrence there is no earlier selection. Even allowing
-- arbitrary row declarations, a frozen choice cannot implement a fresh
-- test of flag on the two otherwise identical requests.
theorem noFreshTest (ds : List Site) :
    let x := graph.table (input []) 3
    let g := frozen x ds
    ¬ (route g (input [1]) 0 "y" = some (rowPath 0 ++ [.key "y"]) ∧
       route g (input [0]) 0 "y" = none) := by
  intro x g h
  have eq : route g (input [1]) 0 "y" = route g (input [0]) 0 "y" := by
    exact congrArg (fun a : Option Addr => (a.map (Step.index 0 :: ·)).map (Step.key "rows" :: ·))
      (lastKey g allows _ (Object.empty.write "flag" (some (.number 1)))
        (Object.empty.write "flag" (some (.number 0))) "y")
  rw [h.1,h.2] at eq
  contradiction

#print axioms lastKey
#print axioms noFreshTest

end Checks.Blueprint.RowSelection
