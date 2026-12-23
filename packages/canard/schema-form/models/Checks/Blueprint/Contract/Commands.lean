import Checks.Blueprint.Contract.ArrayInput

namespace Checks.Blueprint.Contract.Commands

open Wave.Algebra Wave.Algebra.Value.Path Wave.StepWave Wave.StepWave.Form
open Wave.StepWave.Tree (Addr Raw)
local instance : DecidableEq Step := Schema.eqStep

-- A bare string retains the original top-level watch syntax. In a
-- path, JSON strings are object keys and natural numbers are indices.
def path : Data → Result Addr
  | .str k => .ok [.key k]
  | .arr xs => xs.mapM fun v => match v with
    | .str k => pure (.key k)
    | .num i => pure (.index i)
    | _ => throw "expected key or index"
  | _ => .error "expected field name or path"

def group (doc : Data) (k : String) : Result (List String) := do
  let props ← members doc [] "properties"
  let q : Addr := [.key "options",.key "virtual",.key k]
  let some g := ((doc.get "options").bind (·.get "virtual")).bind (·.get k)
    | throw (pointer q ++ " unknown group")
  Controls.keys q (props.map fun (name,_) => (name,[])) g

def tuple (a : Model) (t : State) (ks : List String) :=
  ks.map fun k => Engine.field a t [.key k]

def scalar : Data → Result (Input Nat)
  | .obj _ | .arr _ => .error "expected a scalar value"
  | d => .ok (Input.ofValue d.value)

def pack (ks : List String) (vs : List (Input Nat)) : Result (Engine.Command Nat) := do
  unless ks.length == vs.length do throw "group arity mismatch"
  return (true,(ks.zip vs).foldl (fun o e => o.write e.1 (some e.2)) Object.empty)

def objectInput (mode : String) (d : Data) : Result (Engine.Command Nat) := do
  if (d.index []).any (fun entry => match entry.2 with | .arr _ => true | _ => false) then
    throw "use set on the array path for a whole-array replacement"
  let .object o := Input.ofValue d.value | throw "expected object command"
  return (mode == "merge",o)

-- Keep the finite syntax of supplied rows until the first reading.
-- A shifted survivor has no entry here, even when its index is new.
def arrayEdit (n : Nat) : String → List Data → Result (Edit Nat × List (Nat × Data))
  | "insert",[.num i,d] => .ok (.method (.insert i (some d.value)),if i ≤ n then [(i,d)] else [])
  | "insert",[.num i] => .ok (.method (.insert i none),[])
  | "remove",[.num i] => .ok (.method (.remove i),[])
  | "push",[d] => .ok (.method (.push (some d.value)),[(n,d)])
  | "push",[] => .ok (.method (.push none),[])
  | "pop",[] => .ok (.method .pop,[])
  | "clear",[] => .ok (.method .clear,[])
  | "set",[.arr xs] => .ok (.overwrite (Input.ofValue (Data.arr xs).value),xs.zipIdx.map Prod.swap)
  | _,_ => .error "invalid array command"

-- Only supplied data can contribute to the first reading. In particular,
-- schema recursion and the structure budget do not bound input depth.
def height (d : Data) : Nat :=
  match d with
  | .obj xs => (xs.map fun x => height x.2 + 1).foldl max 0
  | .arr xs => (xs.map fun x => height x + 1).foldl max 0
  | _ => 0
termination_by sizeOf d
decreasing_by
  all_goals
    rename_i h
    have lt := List.sizeOf_lt_of_mem h
    simp only [Data.arr.sizeOf_spec, Data.obj.sizeOf_spec]
    first | omega | cases ‹String × Data›; simp_all only [Prod.mk.sizeOf_spec]; omega

-- No field has been hidden yet. Undeclared paths accept their original
-- kind. Neither a default nor a branch decision enters this reading.
def snapshot (a : Model) (input : Data) (raw : Raw Nat) :=
  Wave.Schema.Graph.Reading.compose a.base (fun _ => true) [] raw (height input)

def start (a : Model) (input : Data) :=
  Transition.initial a (snapshot a input) (some input.value)

abbrev Start := Option State × List String

def submit (compiled : Compiled) (t : State) (doc init : Data) (mode : String) (d : Data) :
    Result Start := do
  let a := compiled.program
  let old := t.1.1.shape
  let past := (a.frame old).keys
  let obj := fun c => (some (NestedEdit.submit c a t),past)
  match mode,d with
  | "reset",.bool true => return (start a init,[])
  | "merge",_ | "overwrite",_ =>
    unless (Engine.root a t).any (fun v => match v with | .object _ => true | _ => false) do
      throw "object command needs an object root"
    return obj (← objectInput mode d)
  | "virtual",.arr [.str name,.arr vs] =>
    let ks ← group doc name
    return obj (← pack ks (← vs.mapM scalar))
  | "clearVirtual",.str name =>
    let ks ← group doc name
    return obj (← pack ks (List.replicate ks.length .undefined))
  | _,.arr (address :: args) =>
    let p ← path address
    unless Engine.live a t p do throw (pointer p ++ " inactive or missing field")
    let replacing := match mode,args with | "set",[.arr _] => true | _,_ => false
    if replacing || ["insert","remove","push","pop","clear"].contains mode then
      unless replacing || (Engine.field a t p).any (fun v => match v with
          | .array _ => true | _ => false) do throw (pointer p ++ " expected array")
      let rs := positions (read? t.1.1.root p).join
      let (e,items) ← arrayEdit rs.length mode args
      let (u,keys) := ArrayInput.submit compiled t p rs e items
      return (some u,keys)
    let v ← match mode,args with
      | "set",[v] => scalar v
      | "delete",[] => pure Input.undefined
      | _,_ => throw "expected a scalar set, a deletion or a method on an array"
    if let some (k::ks) := NestedEdit.keys p then
      let payload := ks.foldr (fun h x => Input.object (Object.empty.write h (some x))) v
      return obj (true,Object.empty.write k (some payload))
    -- Indexed leaf updates in a fixed layout retain their observations.
    let u := change a.model Schema.namesAt Schema.depthOf t p (.overwrite v)
      (fun _ raw => (raw,t.2)) some
    if u.1.1.shape.isSome && decide (u.1.1.shape ≠ old) then
      throw "indexed value changed the layout outside the leaf contract"
    return (some u,past)
  | _,_ => throw "unknown command or malformed arguments"

end Checks.Blueprint.Contract.Commands
