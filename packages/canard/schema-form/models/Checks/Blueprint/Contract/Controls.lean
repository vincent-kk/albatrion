import Checks.Blueprint.Contract.Parts

namespace Checks.Blueprint.Contract.Controls

open Wave.Algebra Wave.Algebra.Value.Path Wave.StepWave Wave.StepWave.Form
open Wave.StepWave.Tree (Addr Raw)
local instance : DecidableEq Step := Schema.eqStep

-- A group has no declaration edge. Its ordered list is resolved against
-- the same object properties as a direct child control.
def keys (p : Addr) (props : List (String × Addr)) (group : Data) : Result (List String) := do
  let .obj [("fields",.arr members@(_::_))] := group
    | throw (pointer p ++ " expected a nonempty fields group")
  let ks ← members.mapM fun v => do
    let .str k := v | throw (pointer p ++ " expected a field name")
    unless (props.lookup k).isSome do throw (pointer p ++ " unknown member " ++ k)
    return k
  unless ks.eraseDups.length == ks.length do throw (pointer p ++ " duplicate member")
  return ks

def options (b : Blueprint) : Result Blueprint := b.mapM fun (p,n) => do
  let opts ← members n.source p "options"
  let q := p ++ [.key "options"]
  for (k,v) in opts do
    match k,v with
    | "virtual",_ | "terminal",_ | "omitEmpty",.bool _ | "omitTrailingEmpty",.bool _ => pure ()
    | "omitEmpty",_ | "omitTrailingEmpty",_ => throw (pointer (q ++ [.key k]) ++ " expected boolean")
    | _,_ => throw (pointer (q ++ [.key k]) ++ " outside contract")
  let groups ← members (.obj opts) q "virtual"
  for (k,v) in groups do
    let atGroup := q ++ [.key "virtual",.key k]
    if (n.properties.lookup k).isSome then throw (pointer atGroup ++ " shadows a real field")
    let _ ← keys atGroup n.properties v
  match opts.lookup "terminal" with
  | some (.bool true) =>
    let some (.str ty) := n.source.get "type" | throw (pointer q ++ " expected explicit type")
    unless ["object","array"].contains ty do
      throw (pointer q ++ " expected an object or array terminal")
    unless n.sites.length == 1 && groups.isEmpty &&
        ["if","oneOf","anyOf","allOf"].all (fun k => (n.source.get k).isNone) do
      throw (pointer q ++ " expected an isolated terminal")
    return (p,{ n with properties := [], initial := [], item := none })
  | some (.bool false) | none => return (p,n)
  | _ => throw (pointer q ++ " expected boolean terminal")

abbrev Resolve := Addr → String → Option Gate

def active (resolve : Resolve) (p : Addr) (v : Data) : Result Gate := do
  match v with
  | .bool flag => return fun _ _ => flag
  | .str expr =>
    let some g := resolve p expr | throw (pointer (p ++ [.key "active"]) ++ " no host binding")
    return g
  | _ => throw (pointer p ++ " expected an active expression")

-- The owner supplies the reference base. Apply the guard to the edge
-- at the use site, so a reference to this child elsewhere cannot inherit it.
def owners (b : Blueprint) : Result (List (Addr × Addr × Data)) := do
  let mut out : List (Addr × Addr × Data) := []
  for (p,n) in b do
    let args ← members n.source p "controls"
    let q := p ++ [.key "controls"]
    let fields ← match args.lookup "fields" with
      | some (.arr groups) => do
        let mut fields := []
        for (group,i) in groups.zipIdx do
          let atGroup := q ++ [.key "fields",.index i]
          let some (.arr targets@(_::_)) := group.get "targets"
            | throw (pointer atGroup ++ " expected targets")
          let some controls := group.get "controls"
            | throw (pointer atGroup ++ " expected controls")
          for target in targets do
            let .str k := target | throw (pointer atGroup ++ " expected a field name")
            fields := (k,atGroup ++ [.key "controls"],controls) :: fields
        pure fields.reverse
      | _ => do
        pure ((← members (.obj args) q "fields").map fun (k,v) =>
          (k,q ++ [.key "fields",.key k],v))
    for (k,d,v) in fields do
      let some target := n.properties.lookup k | throw (pointer d ++ " expected a direct child")
      let .obj pairs := v | throw (pointer d ++ " expected child controls")
      unless pairs.all (fun (name,_) => ["active","default","derived"].contains name) do
        throw (pointer d ++ " unsupported child control")
      out := (target,d,v) :: out
  return out.reverse

def enabled (parent own : List Gate) := Parts.guardAll (parent ++ own)

theorem both (parent own : List Gate) (root : Raw Nat) (p : Addr) :
    enabled parent own root p = true ↔
      (∀ g ∈ parent, g root p = true) ∧ (∀ g ∈ own, g root p = true) := by
  simp [enabled,Parts.guardAll,List.all_append]

#print axioms both
end Checks.Blueprint.Contract.Controls
