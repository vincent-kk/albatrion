import Checks.Blueprint.Contract.Tags

namespace Checks.Blueprint.Contract

open Wave.Algebra Wave.Algebra.Value.Path Wave.StepWave Wave.StepWave.Form
open Wave.StepWave.Tree (Addr Raw)
local instance : DecidableEq Step := Schema.eqStep

-- The host compiles an original if pointer in the full document.
-- Its predicate receives only the reading at the current occurrence.
abbrev Validator := Data → Addr → Option (Raw Nat → Bool)

namespace Parts

abbrev Part := Fragments.Part Gate Addr
abbrev Plans := List (Addr × Part)
-- The second projection contains only declarations available before
-- sampling any guard. Active controls constrain presence after this read.
abbrev Planned := Part × List Addr
abbrev Build := StateT (List (Addr × Planned)) (Except String)

def condition (plugin : Option Validator) (doc : Data) (p : Addr) :
    Result (Option Gate) := do
  let some request := plugin | return none
  let q := p ++ [.key "if"]
  let some test := request doc q | throw (pointer q ++ " no validator binding")
  return some (fun root path => test (read? root path).join)

def children (q : Addr) (xs : List Data) : List Addr :=
  (List.range xs.length).map fun i => q ++ [.index i]

-- Untagged alternatives must say how to select their contributions.
-- Each conditional wrapper owns its then and else. A successful whole
-- branch validation is never used to guess which fields to display.
def conditional (b : Blueprint) (p : Addr) : Bool :=
  match b.lookup p with
  | none => false
  | some n =>
    n.sites.any (fun q => (b.lookup q).any fun t => (t.source.get "if").isSome) &&
    n.sites.all fun q => (b.lookup q).any fun t =>
      match t.source with
      | .obj pairs => pairs.all fun (k,_) =>
        ["if","then","else","$ref","$defs","title","description","required"].contains k
      | _ => false

def block (b : Blueprint) (plugin : Option Validator) (doc : Data)
    (sub : Addr → Build Planned) (p : Addr) : Build Planned := do
  let some n := b.lookup p | throw (pointer p ++ " missing declaration")
  let .obj pairs := n.source | throw (pointer p ++ " expected object")
  let mut parts : List Part := [.site p]
  let mut fixed := [[p]]
  for (k,v) in pairs do
    let q := p ++ [.key k]
    match k,v with
    | "if",_ =>
      if (n.source.get "then").isSome || (n.source.get "else").isSome then
        let some g ← liftM (condition plugin doc p) | continue
        let arm := fun key => if (n.source.get key).isSome then Prod.fst <$> sub (p ++ [.key key])
          else pure (.allOf [])
        parts := .cond g (← arm "then") (← arm "else") :: parts
    | "allOf",.arr xs =>
      let ps ← (children q xs).mapM sub
      parts := .allOf (ps.map Prod.fst) :: parts
      fixed := (ps.flatMap Prod.snd) :: fixed
    | "anyOf",.arr xs | "oneOf",.arr xs =>
      let ps := children q xs
      let guards ← if (Tags.name n.source).isSome then liftM (Tags.group b q ps)
        else do
          unless ps.all (conditional b) do
            throw (pointer q ++ " expected conditional wrappers or kind discriminator")
          pure (ps.map fun a => ((fun _ _ => true : Gate),a))
      let choices ← guards.mapM fun (g,a) => do return (g,(← sub a).1)
      parts := (if k == "oneOf" then .oneOf choices else .anyOf choices) :: parts
    | _,_ => pure ()
  return (.allOf parts.reverse,fixed.reverse.flatten)

-- Reuse plans by source address. No occurrence readings enter the cache.
-- Only in-place edges consume this syntax bound. Child edges stay in b.
def plan (b : Blueprint) (plugin : Option Validator) (doc : Data)
    (gate : Addr → Option Gate) : Nat → Addr → Build Planned
  | 0,p => throw (pointer p ++ " cyclic in-place expansion outside contract")
  | fuel+1,p => do
    if let some part := (← get).lookup p then return part
    let some n := b.lookup p | throw (pointer p ++ " missing declaration")
    let sub := plan b plugin doc gate fuel
    let chunks ← n.sites.mapM (block b plugin doc sub)
    let part : Part := .allOf (chunks.map Prod.fst)
    let result ← match n.sites.filterMap gate with
      | [] => pure part
      | [g] => pure (.cond g part (.allOf []))
      | _ => throw (pointer p ++ " multiple active controls outside contract")
    let planned := (result,chunks.flatMap Prod.snd)
    modify fun known => (p,planned) :: known
    return planned

def preparePlans (b : Blueprint) (plugin : Option Validator) (doc : Data)
    (gate : Addr → Option Gate) : Result (List (Addr × Planned)) := do
  let visit := plan b plugin doc gate b.length
  let (_,plans) ← (b.forM fun (p,_) => do let _ ← visit p; pure ()).run []
  return plans

def expression (plans : Plans) (p : Addr) : Part :=
  (plans.lookup p).getD (.allOf [])

-- Lower once for each stored plan, before reading any occurrence.
def lowered (plans : Plans) : Plans :=
  plans.map fun (p,e) => (p,ActiveBranches.lower e)

theorem loweredAt (plans : Plans) :
    expression (lowered plans) = fun p => ActiveBranches.lower (expression plans p) := by
  funext p
  induction plans with
  | nil => rfl
  | cons head tail ih =>
    obtain ⟨q,e⟩ := head
    by_cases same : p = q
    · subst q; simp [expression,lowered]
    · simpa [expression,lowered,List.lookup,show (p == q) = false by simp [same]] using ih

def schema (b : Blueprint) (plans : Plans) : Schema Nat Addr :=
  Fragments.graph [[]] (fun p => ((b.lookup p).map Node.properties).getD [])
    (fun p i => ((b.lookup p).map (fun n => n.items i)).getD [])
    (expression (lowered plans))
    (fun root p g => g root p) (fun _ _ _ => true)

-- Check the graph used by the adapter, including declaration order.
-- Full document validation remains with the plugin.
theorem sameGraph (b : Blueprint) (plans : Plans) (check : Raw Nat → Addr → Addr → Bool) :
    schema b plans =
      Fragments.graph [[]] (fun p => ((b.lookup p).map Node.properties).getD [])
        (fun p i => ((b.lookup p).map (fun n => n.items i)).getD [])
        (expression plans) (fun root p g => g root p) check := by
  rw [schema,loweredAt]
  exact ActiveBranches.graph_eq _ _ _ _ _ _ _

#print axioms sameGraph

end Parts
end Checks.Blueprint.Contract
