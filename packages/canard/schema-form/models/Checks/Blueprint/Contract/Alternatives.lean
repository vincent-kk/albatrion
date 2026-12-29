import Checks.Blueprint.Contract.Services
import Checks.Blueprint.Contract.Scenario

namespace Checks.Blueprint.Contract.Alternatives
open Checks.Blueprint.Contract Wave.Algebra Wave.Algebra.Value.Path Wave.StepWave Wave.StepWave.Form
open Scenario
local instance : DecidableEq Step := Schema.eqStep

def bindings (spec : Data) : Host := { Services.host with
  active := fun _ s => do
    let n ← match s with
      | "./a === 1" | "../a === 1" => some 1
      | "./a === 2" | "../a === 2" => some 2
      | _ => none
    return fun r p =>
      let q := if s.startsWith "../" then p.dropLast else p
      (Engine.numeric Nat).take (read? r (q ++ [.key "a"])).join == some n
  derived := fun _ s => match s with
    | "../a + 1" => some (Services.unary "a" (· + 1))
    | "../a + 2" => some (Services.unary "a" (· + 2))
    | _ => none
  inject := fun p => do
    let .arr [w] ← (spec.get "inject").bind (·.get (pointer p)) | none
    let .num n ← (w.get "write").bind (·.get "/out") | none
    return fun _ _ _ => [(Address.key [.key "out"],some (.number n))]
  permits := fun _ _ _ => true }

def runOne (spec : Data) : Result Table := do
  let some doc := spec.get "schema" | throw "missing schema"
  let some value := spec.get "initial" | throw "missing initial"
  let some steps := spec.get "steps" | throw "missing steps"
  let watch := contract_json% r#"["a","p","q","k","out",["r",0,"p"],[]]"#
  let fmt := fun v => match v with
    | some (.object o) => "public.p=" ++ showValue (o.read "p")
    | _ => showValue v
  run (bindings spec) 40 8 doc (.obj [("initial",value),("steps",steps),("watch",watch)]) fmt

-- Competing declarations retain their source identity and rank. Only
-- settings supplied through an open alternative lose eligibility.
theorem competition (d : Site) :
    d.shared.ptr = d.ptr ∧ d.shared.rank = d.rank ∧
    (d.shared.offers = true ↔ d.scope = .regular) := by
  rcases d with ⟨p, r, s, _⟩
  cases s <;> simp [Site.shared, Site.offers]

-- A shared parent cannot disqualify a sole declaration of its child.
theorem freshChild (d : Site) (p : Tree.Addr) (i : Nat) :
    d.shared.child p i = d.child p i ∧ (d.child p i).offers = true := by
  rcases d with ⟨q, r, s, _⟩
  cases s <;> exact ⟨rfl, rfl⟩

#print axioms competition
#print axioms freshChild

-- Both branches enter the same row. Its children are counted separately.
-- Only the first declares x, both declare y, and the second declares z.
#guard settled (run Services.host 40 8 (contract_json% r#"{
  "type":"array","anyOf":[
    {"items":{"type":"object","properties":{"x":{"default":1},"y":{"default":2}}}},
    {"items":{"type":"object","properties":{"y":{"default":3},"z":{"default":4}}}}
  ]}"#) (contract_json% r#"{
  "initial":[{}],"steps":[],"watch":[[0,"x"],[0,"y"],[0,"z"]]
  }"#)) == some [["1","undefined","4"]]

def inputs := contract_json% (include_str "Alternatives.json")

def matchesCase (id : String) (t : Table) : Bool := Id.run do
  let some rows := settled (.ok t) | return false
  let column := fun (i : Nat) => rows.filterMap (·[i]?)
  let p := column 1
  let requests := ((t.drop 2).filterMap (·[10]?)).filter (· != "-")
  return match id with
    | "Q1a" | "Q1b" | "Q1c" | "Q1f" | "Q3a" | "Q3c" | "Q5a" | "Q5b" | "Q6a" | "Q14e" => p == ["3"]
    | "Q1d" | "Q1e" | "Q1g" | "Q6b" | "Q13c" => p == ["5"]
    | "Q2a" | "Q2b" | "Q3b" | "Q3d" | "Q13" | "Q13b" => p == ["undefined"]
    | "Q2c" => p == ["3"] && column 2 == ["5"]
    | "Q4" => p == ["3"] && column 3 == ["2"]
    | "Q7a" => p == ["2","5"]
    | "Q7b" | "Q8" => p == ["undefined","undefined"]
    | "Q7c" => p == ["off","3"]
    | "Q9a" | "Q9c" => column 4 == ["11","11"] && requests == ["#/out=11","#/out=11"]
    | "Q9b" => column 4 == ["undefined","undefined"] && requests.isEmpty
    | "Q10a" => p == ["\"\""] && column 6 == ["public.p=\"\""]
    | "Q10b" => p == ["\"\""] && column 6 == ["public.p=undefined"]
    | "Q11" => p == ["off","off","off"]
    | "Q12a" | "Q12b" => column 5 == ["3"]
    | "Q14a" | "Q14b" | "Q14c" | "Q14d" => p == ["5","5"]
    | _ => false

#eval show IO Unit from do
  let .arr specs := inputs | throw (IO.userError "expected list")
  let mut ids := []
  for s in specs do
    let some (.str name) := s.get "name" | throw (IO.userError "missing name")
    let some id := (name.splitOn " ").head? | throw (IO.userError "missing case ID")
    ids := id :: ids
    let table := runOne s
    IO.println ("## " ++ name)
    IO.println (render table)
    unless table.toOption.any (matchesCase id) do throw (IO.userError name)
  unless ids.eraseDups.length == 39 && ids.length == 39 do throw (IO.userError "expected 39 cases")

end Checks.Blueprint.Contract.Alternatives
