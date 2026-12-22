import Checks.Blueprint.ExtraRoute
import Checks.Blueprint.InjectOrder
import Wave.Algebra.Array.Methods.Basic

namespace Checks.Blueprint.Users

open Wave.Algebra Wave.Algebra.Value.Path Wave.StepWave Wave.StepWave.Form
open Wave.StepWave.Tree (Raw Addr Entry)

inductive Site where
  | root | source | users | user | name | age
  deriving DecidableEq

def graph : Schema Nat Site where
  roots := [.root]
  properties := fun d => match d with
    | .root => [("source",.source),("users",.users)]
    | .user => [("name",.name),("age",.age)]
    | _ => []
  items := fun d _ => if d == .users then [.user] else []
  expand := fun _ _ d => [d]

def allows (d : Site) (k : Value.Kind) : Bool := match d with
  | .root | .user => decide (k = .object)
  | .users => decide (k = .array)
  | .name => decide (k = .string)
  | _ => decide (k = .number)

def row : Addr := [.key "users",.index 0]

def names : Activity.Extras.Nested.Names where
  slot _ _ := true
  keys p := (graph.names (p.foldl graph.targets graph.roots)).foldl
    (fun o k => o.write k (some ())) Object.empty

-- Plain absolute paths in this fixture have no escaped tokens.
def model (deep extra : Bool) :=
  {(InjectOrder.program none).model with
    addr := fun _ => Address.addr
    permits := fun _ k _ => k == "source"
    locate := fun _ _ j r =>
      match j.toList with
      | '/' :: tail => (ExtraRoute.locate graph allows (fun _ _ => extra) deep r
          ((Wave.Schema.Graph.Pointer.split tail).map String.ofList)).map Address.key
      | _ => none}

def users (name : String) : Value Nat :=
  .array (Wave.Algebra.Array.ofItems [some (.object
    (Object.empty.write "name" (some (.string name))))])

def start : Raw Nat := some (.object ((Object.empty.write "source" (some (.number 1))).write
  "users" (some (.array (Wave.Algebra.Array.ofItems [])))))

def entries : List (Entry Nat) := Tree.pending "source"
  [("/users",some (users "A")),("/users/0/age",some (.number 20)),
   ("/users/0/meta/color",some (.string "red")),("/users/0/name",some (.string "B")),
   ("/users/1/name",some (.string "C"))]

def run (deep extra : Bool) (es : List (Entry Nat)) :=
  Tree.applyAll start (Tree.routed (model deep extra) none start es)

def text : Raw Nat → String
  | some (.string s) => s
  | some (.number n) => toString n
  | _ => "-"

abbrev Row := Nat × String × String × String

def inspect (r : Raw Nat) : Row :=
  let raw := Partition.strip names [] r
  let xs := Partition.extra names r row
  let get := fun k => text (read? raw (row ++ [.key k])).join
  ((positions (read? raw [.key "users"]).join).length,get "name",get "age",
    text (read? (xs.read "meta") [.key "color"]).join)

def trace (deep extra : Bool) :=
  (List.range 6).map fun i => inspect (run deep extra (entries.take i))

def expected (color : String) : List Row :=
  [(0,"-","-","-"),(1,"A","-","-"),(1,"A","20","-"),
   (1,"A","20",color),(1,"B","20",color),(1,"B","20",color)]

theorem traces :
    trace false true = expected "-" ∧ trace true true = expected "red" ∧
    trace true false = expected "-" := by
  refine ⟨?_,?_,?_⟩ <;> decide +kernel

theorem replace :
    let extra := ("source","/users",some (users "D"))
    inspect (run true true (entries ++ [extra])) = (1,"D","-","-") := by
  decide +kernel

local instance : DecidableEq Step := Schema.eqStep

theorem split :
    let v := run true true (entries.take 2)
    let ns := ["users","0","meta","color"]
    AddressSplit.absolute (row ++ [.key "age"]) 1 ["meta","color"] = some ns ∧
    AddressSplit.cut graph allows graph.roots v ns = some (row,["meta","color"]) ∧
    (read? (Partition.strip names [] (run true true entries)) (row ++ [.key "meta"])).join.isNone ∧
    ExtraRoute.locate graph allows (fun _ _ => true) true v ["users","00","age"] = none := by
  decide +kernel

#print axioms traces
#print axioms replace
#print axioms split

def more (deep : Bool) (tail : List (String × Raw Nat)) :=
  let r := run deep true (entries.take 1 ++ Tree.pending "source" tail)
  (Partition.extra names r row).read "meta"

def badge := Value.object (Object.empty.write "id" (some (Value.number 4)))
def colors (deep : Bool) :=
  let m := more deep [("/users/0/meta",some badge),("/users/0/meta/color",some (.string "red"))]
  (text (read? m [.key "id"]).join,text (read? m [.key "color"]).join)

theorem siblings : colors false = ("4","-") ∧ colors true = ("4","red") := by
  decide +kernel

theorem shape :
    let k := "/users/0/meta"
    let zero := ("/users/0/meta/0",some (Value.number 7))
    let asArray := more true [(k,some (.array (Wave.Algebra.Array.ofItems [none]))),zero]
    let asObject := more true [zero]
    let empty := more true [(k,some (.array (Wave.Algebra.Array.ofItems []))),zero]
    text (read? asArray [.index 0]).join = "7" ∧
    text (read? asObject [.key "0"]).join = "7" ∧
    empty.map Value.kind = some .array ∧ (positions empty).length = 0 := by
  decide +kernel

#print axioms siblings
#print axioms shape

def display (r : Row) : String :=
  let (size,name,age,color) := r
  s!"{size} | {name} | {age} | {color}"

#eval IO.println <| Id.run do
  let labels := ["start"] ++ entries.map (fun e => e.2.1)
  let checks := (expected "-").zip (expected "red")
  return String.intercalate "\n" ((labels.zip checks).map fun (label,a,b) =>
    s!"| {label} | {display a} | {display b} |")

end Checks.Blueprint.Users
