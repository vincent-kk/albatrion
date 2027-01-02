import Checks.Blueprint.Contract.Json
import Wave.StepWave.Engine

namespace Checks.Blueprint.Contract

open Wave.Algebra Wave.Algebra.Value.Path Wave.StepWave Wave.StepWave.Form
open Wave.StepWave.Tree (Addr Raw)

local instance : DecidableEq Step := Schema.eqStep

namespace Data

def get (d : Data) (k : String) : Option Data :=
  match d with
  | .obj pairs => pairs.lookup k
  | _ => none

def value : Data → Value Nat
  | .str s => .string s
  | .num n => .number n
  | .bool b => .boolean b
  | .null => .null
  | .arr xs => .array (Wave.Algebra.Array.ofItems (xs.map fun x => some x.value))
  | .obj pairs => .object (pairs.foldl (fun o e => o.write e.1 (some e.2.value)) Object.empty)
termination_by d => sizeOf d
decreasing_by
  all_goals
    rename_i h
    have lt := List.sizeOf_lt_of_mem h
    simp only [Data.arr.sizeOf_spec, Data.obj.sizeOf_spec]
    first | omega | cases ‹String × Data›; simp_all only [Prod.mk.sizeOf_spec]; omega

-- Enumerate syntax, never follow a reference during this walk.
def index (p : Addr) (d : Data) : List (Addr × Data) :=
  (p,d) :: match d with
    | .obj pairs => pairs.flatMap fun e => index (p ++ [.key e.1]) e.2
    | .arr xs => ((xs.map fun x => fun (i : Nat) => index (p ++ [.index i]) x).zipIdx).flatMap
        fun e => e.1 e.2
    | _ => []
termination_by sizeOf d
decreasing_by
  all_goals
    rename_i h
    have lt := List.sizeOf_lt_of_mem h
    simp only [Data.arr.sizeOf_spec, Data.obj.sizeOf_spec]
    first | omega | cases ‹String × Data›; simp_all only [Prod.mk.sizeOf_spec]; omega

end Data

-- Only these positions are schema declarations in the executable subset.
def location : Addr → Bool
  | [] => true
  | .key "properties" :: .key _ :: tail
  | .key "$defs" :: .key _ :: tail
  | .key "prefixItems" :: .index _ :: tail
  | .key "allOf" :: .index _ :: tail
  | .key "anyOf" :: .index _ :: tail
  | .key "oneOf" :: .index _ :: tail
  | .key "then" :: tail
  | .key "else" :: tail
  | .key "items" :: tail => location tail
  | _ => false

def catalog (doc : Data) := (doc.index []).filter fun e => location e.1

def pointer (p : Addr) : String :=
  String.ofList ('#' :: Wave.Schema.Graph.Pointer.render (p.map Route.spelling))

abbrev Result := Except String

structure Node where
  source : Data
  sites : List Addr
  properties : List (String × Addr)
  initial : List Addr
  item : Option Addr

def Node.items (n : Node) (i : Nat) : List Addr :=
  (n.initial[i]? <|> n.item).toList

abbrev Blueprint := List (Addr × Node)

def members (d : Data) (p : Addr) (k : String) : Result (List (String × Data)) :=
  match d.get k with
  | none => .ok []
  | some (.obj xs) => .ok xs
  | _ => .error (pointer (p ++ [.key k]) ++ " expected object")

-- Missing links and direct loops are diagnosed before running a form.
-- References through a property or an item stay as graph edges.
def prepare (doc : Data) : Result Blueprint := do
  let entries := catalog doc
  let pool := entries.map Prod.fst
  let admit := fun p => decide (p ∈ pool)
  let raw := doc.value
  for (p,d) in entries do
    let .obj pairs := d | throw (pointer p ++ " expected schema object")
    for (k,_) in pairs do
      unless ["$defs","$ref","type","properties","prefixItems","items","default","controls",
        "title","description","additionalProperties","$schema","required","const","enum",
        "if","then","else","allOf","anyOf","oneOf","options"].contains k do
        throw (pointer (p ++ [.key k]) ++ " outside contract")
    if let some dialect := d.get "$schema" then
      let .str "https://json-schema.org/draft/2020-12/schema" := dialect
        | throw (pointer p ++ " unsupported dialect")
    if let some extra := d.get "additionalProperties" then
      let .bool true := extra | throw (pointer p ++ " unsupported additionalProperties")
    if let some (.str ref) := d.get "$ref" then
      if ref.toList.contains '%' then
        throw (pointer (p ++ [.key "$ref"]) ++ " URI escapes require host resolution")
    for k in ["allOf","anyOf","oneOf"] do
      if let some x := d.get k then
        let .arr (_::_) := x | throw (pointer (p ++ [.key k]) ++ " expected nonempty array")
    if let some x := d.get "if" then
      match x with
      | .obj _ | .bool _ => pure ()
      | _ => throw (pointer (p ++ [.key "if"]) ++ " expected condition schema")
    let _ ← members d p "$defs"
    if (StaticRef.link raw admit p).isNone then
      throw (pointer (p ++ [.key "$ref"]) ++ " invalid or unsupported local reference")
  entries.mapM fun (p,d) => do
    let some chain := StaticRef.chain raw admit pool.length p
      | throw (pointer p ++ " direct reference cycle")
    let props ← members d p "properties"
    let initial ← match d.get "prefixItems" with
      | none => pure []
      | some (.arr (_::xs)) => pure ((List.range (xs.length+1)).map
          fun i => p ++ [.key "prefixItems",.index i])
      | _ => throw (pointer p ++ " expected nonempty prefixItems")
    let item := (d.get "items").map fun _ => p ++ [.key "items"]
    return (p,⟨d,chain.reverse,props.map (fun e => (e.1,p ++ [.key "properties",.key e.1])),
      initial,item⟩)

-- The finite syntax supplies the bound used above. It is unrelated
-- to the allowed depth of the data tree or to the wave budget.
theorem directFailure (doc : Data) (p : Addr)
    (start : p ∈ (catalog doc).map Prod.fst) :
    let pool := (catalog doc).map Prod.fst
    let allow := fun q => decide (q ∈ pool)
    let raw := doc.value
    (∀ q ∈ pool, (StaticRef.link raw allow q).isSome = true) →
    (StaticRef.chain raw allow pool.length p = none ↔
      ∃ q i d, i + (d+1) ≤ pool.length ∧ DirectPath.Walk raw allow p q i ∧
        DirectPath.Walk raw allow q q (d+1)) := by
  intro pool allow raw valid
  have closed : ∀ q r, q ∈ pool → StaticRef.link raw allow q = some (some r) → r ∈ pool :=
    fun _ _ _ h => of_decide_eq_true (ReferenceBound.target raw allow h)
  have cover := ReferenceBound.covered raw allow pool p start closed
  rw [ReferenceBound.classify raw allow pool p cover]
  refine ⟨?_,Or.inr⟩
  rintro (⟨q,i,_,walk,bad⟩ | loop)
  · have ok := valid q (cover q i walk)
    rw [bad] at ok
    contradiction
  · exact loop

theorem atIndex (n : Node) (i : Nat) (inside : i < n.initial.length) :
    n.items i = [n.initial[i]] := by
  simp [Node.items,inside]

theorem afterPrefix (n : Node) (i : Nat) (after : n.initial.length ≤ i) :
    n.items i = n.item.toList := by
  simp [Node.items,List.getElem?_eq_none after]

#print axioms directFailure
#print axioms atIndex
#print axioms afterPrefix

end Checks.Blueprint.Contract
