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
  for (k,_) in opts do
    unless ["virtual","terminal"].contains k do throw (pointer (q ++ [.key k]) ++ " outside contract")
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
def owners (resolve : Resolve) (b : Blueprint) : Result (List (Addr × Gate)) := do
  let mut out : List (Addr × Gate) := []
  for (p,n) in b do
    let args ← members n.source p "controls"
    let q := p ++ [.key "controls"]
    let fields ← members (.obj args) q "fields"
    for (k,v) in fields do
      let d := q ++ [.key "fields",.key k]
      let some target := n.properties.lookup k | throw (pointer d ++ " expected a direct child")
      let .obj [("active",arg)] := v | throw (pointer d ++ " expected an active control")
      let g ← active resolve d arg
      out := (target,fun r child => g r child.dropLast) :: out
  return out

def wrap (parent : Option Gate) (e : Parts.Part) : Parts.Part :=
  match parent with
  | none => e
  | some g => .cond g e (.allOf [])

theorem both (parent own : Gate) (e : Parts.Part) (root : Raw Nat) (p : Addr)
    (check : Addr → Bool) :
    let eval := fun part => (Fragments.compile (fun g : Gate => g root p) check part).sites
    eval (wrap (some parent) (wrap (some own) e)) =
      if parent root p && own root p then eval e else [] := by
  cases h : parent root p <;> cases j : own root p <;>
    simp [wrap,Fragments.compile,Fragments.chain,h,j]

#print axioms both
end Checks.Blueprint.Contract.Controls
