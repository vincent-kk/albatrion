import Checks.Blueprint.Contract.Tags

namespace Checks.Blueprint.Contract

open Wave.Algebra Wave.Algebra.Value.Path Wave.StepWave Wave.StepWave.Form
open Wave.StepWave.Tree (Addr Raw)
local instance : DecidableEq Step := Schema.eqStep

-- The host compiles an original if pointer in the full document.
-- Its predicate receives only the reading at the current occurrence.
abbrev Validator := Data → Addr → Option (Raw Nat → Bool)

-- Eligibility belongs to this occurrence, never to a shared reference target.
inductive Scope where
  | regular
  | soleOpen
  | sharedOpen
  deriving DecidableEq

structure Site where
  ptr : Addr
  rank : List Nat
  scope : Scope
  -- Only for a contribution inside an open group at this address.
  grouped : Option (List Value.Kind) := none
  deriving DecidableEq

def Site.direct (ptr : Addr) (rank : List Nat) : Site := ⟨ptr,rank,.regular,none⟩

def Site.allows (localKinds : Addr → List Value.Kind) (d : Site) (k : Value.Kind) :=
  (d.grouped.getD (localKinds d.ptr)).contains k

def Site.offers (d : Site) := d.scope != .sharedOpen

-- Each data edge starts a new comparison. Expanding the same edge through
-- a reference or a fragment preserves its eligibility at this address.
def Site.child (d : Site) (ptr : Addr) (i : Nat) : Site :=
  ⟨ptr,d.rank ++ [0,i],if d.scope == .regular then .regular else .soleOpen,none⟩

def Site.shared (d : Site) : Site :=
  if d.scope == .soleOpen then {d with scope := .sharedOpen} else d

def Site.under (base : List Nat) (scope : Scope) (s : Site) : Site :=
  {s with rank := base ++ s.rank, scope := if s.scope == .regular then scope else s.scope}

-- Data edges contribute depth to precedence. Fragment edges retain their order.
def Site.precedence (s : Site) := pairs s.rank
where
  pairs : List Nat → List Nat
    | k :: i :: rest => k :: (if k = 0 then 0 else i) :: pairs rest
    | rest => rest

namespace Parts

-- An absent selector identifies an open arm even when all other gates succeed.
abbrev Part := Fragments.Part (Option Gate) Site
abbrev Plans := List (Addr × Part)
abbrev Build := StateT Plans (Except String)

def condition (plugin : Option Validator) (doc : Data) (p : Addr) :
    Result (Option Gate) := do
  let some request := plugin | return none
  let q := p ++ [.key "if"]
  let some test := request doc q | throw (pointer q ++ " no validator binding")
  return some (fun root path => test (read? root path).join)

def children (q : Addr) (xs : List Data) : List Addr :=
  (List.range xs.length).map fun i => q ++ [.index i]

-- Prefix every rank. Only unconditional contributions inherit the open
-- alternative's scope. A gate selects its arms, never its siblings.
-- Nested alternatives have already resolved their own selectors.
mutual
  def under (r : List Nat) (scope : Scope) : Part → Part
    | .site d => .site (d.under r scope)
    | .cond g a b => .cond g (under r .regular a) (under r .regular b)
    | .allOf ps => .allOf (blocks r scope ps)
    | .oneOf bs => .oneOf (choices r bs)
    | .anyOf bs => .anyOf (choices r bs)
  def blocks (r : List Nat) (scope : Scope) : List Part → List Part
    | [] => []
    | p :: ps => under r scope p :: blocks r scope ps
  def choices (r : List Nat) : List (Option Gate × Part) → List (Option Gate × Part)
    | [] => []
    | (g,p) :: ps => (g,under r .regular p) :: choices r ps
end

-- Lowering an alternative to guards keeps exactly the same scope
-- boundaries, including those nested below an open field or row.
theorem underLower (r : List Nat) (scope : Scope) (p : Part) :
    under r scope (ActiveBranches.lower p) = ActiveBranches.lower (under r scope p) := by
  induction p using Fragments.Part.rec
    (motive_2 := fun ps => ∀ s, blocks r s (ActiveBranches.parts ps) =
      ActiveBranches.parts (blocks r s ps))
    (motive_3 := fun bs => ∀ s, blocks r s (ActiveBranches.guards bs) =
      ActiveBranches.guards (choices r bs))
    (motive_4 := fun x => under r .regular (ActiveBranches.lower x.2) =
      ActiveBranches.lower (under r .regular x.2)) generalizing scope
  · rfl
  · rename_i g a b ha hb; simp [under,ActiveBranches.lower,ha,hb]
  · rename_i ps ih; simp [under,ActiveBranches.lower,ih]
  · rename_i bs ih; simp [under,ActiveBranches.lower,ih]
  · rename_i bs ih; simp [under,ActiveBranches.lower,ih]
  · rfl
  · rename_i p ps hp ih s; simp [blocks,ActiveBranches.parts,hp,ih]
  · rfl
  · rename_i x ps hp ih s
    obtain ⟨g,p⟩ := x
    simp [ActiveBranches.guards,choices,blocks,under,hp,ih]
  · rename_i g p ih; exact ih .regular

#print axioms underLower

def guarded : Option Gate × Part → Part
  | (none,p) => p
  | (some g,p) => .cond (some g) p (.allOf [])

def block (b : Blueprint) (plugin : Option Validator) (doc : Data)
    (sub : Bool → List Nat → Addr → Build (Option Gate × Part)) (p : Addr) : Build Part := do
  let some n := b.lookup p | throw (pointer p ++ " missing declaration")
  let .obj pairs := n.source | throw (pointer p ++ " expected object")
  let mut parts : List Part := [.site (.direct p [])]
  for (k,v) in pairs do
    let q := p ++ [.key k]
    match k,v with
    | "if",_ =>
      if (n.source.get "then").isSome || (n.source.get "else").isSome then
        let some g ← liftM (condition plugin doc p) | continue
        let arm := fun key => if (n.source.get key).isSome then
          guarded <$> sub false [2,if key == "then" then 0 else 1] (p ++ [.key key])
          else pure (.allOf [])
        parts := .cond (some g) (← arm "then") (← arm "else") :: parts
    | "allOf",.arr xs =>
      let ps ← (children q xs).zipIdx.mapM fun (a,i) => sub false [1,i] a
      parts := .allOf (ps.map guarded) :: parts
    | "anyOf",.arr xs | "oneOf",.arr xs =>
      let ps := children q xs
      let rank := if k == "oneOf" then 3 else 4
      let choices ← if (Tags.name n.source).isSome then do
          let tagged ← liftM (Tags.group b q ps)
          tagged.zipIdx.mapM fun ((tag,a),i) => do
            let arm ← sub tag.isNone [rank,i] a
            match tag with
            | none => return arm
            | some g => return (some g,guarded arm)
        else ps.zipIdx.mapM fun (a,i) => sub true [rank,i] a
      parts := (if k == "oneOf" then .oneOf choices else .anyOf choices) :: parts
    | _,_ => pure ()
  return .allOf parts.reverse

-- A fragment gate decides whether that fragment contributes anything.
-- The same syntax on a field edge is instead tested by Schema.select.
def guards (b : Blueprint) (gate : Addr → Option Gate) (p : Addr) :=
  ((b.lookup p).map Node.sites).getD [] |>.filterMap gate

def guardAll (gs : List Gate) : Gate := fun r p => gs.all (fun g => g r p)

-- Reuse plans by source address. No occurrence readings enter the cache.
-- Only in-place edges consume this syntax bound. Child edges stay in b.
def plan (b : Blueprint) (plugin : Option Validator) (doc : Data)
    (gate : Addr → Option Gate) : Nat → Addr → Build Part
  | 0,p => throw (pointer p ++ " cyclic in-place expansion outside contract")
  | fuel+1,p => do
    if let some part := (← get).lookup p then return part
    let some n := b.lookup p | throw (pointer p ++ " missing declaration")
    let sub := fun (bare : Bool) r q => do
      let localPart ← plan b plugin doc gate fuel q
      let gs := guards b gate q
      -- At the current address an open alternative already shares its
      -- owner's declaration. Its children will be counted independently.
      match gs with
      | [] =>
        let scope := if bare then Scope.sharedOpen else .regular
        pure (none,under r scope localPart)
      | gs => pure (some (guardAll gs),under r .regular localPart)
    let chunks ← n.sites.mapM (block b plugin doc sub)
    let planned : Part := .allOf chunks
    modify fun known => (p,planned) :: known
    return planned

def preparePlans (b : Blueprint) (plugin : Option Validator) (doc : Data)
    (gate : Addr → Option Gate) : Result Plans := do
  let visit := plan b plugin doc gate b.length
  let (_,plans) ← (b.forM fun (p,_) => do let _ ← visit p; pure ()).run []
  return plans

def expression (plans : Plans) (p : Addr) : Part :=
  (plans.lookup p).getD (.allOf [])

abbrev Kinds := Addr → List Value.Kind

-- A group's mode depends on its declarations, before sampling any guard.
-- Open arms retain their edges and settings in both modes.
structure Arm where
  isOpen : Bool
  sites : List Site

def group (kinds : Kinds) (selective : Bool) (arms : List Arm) : List Site :=
  let union := if selective then Value.Kind.all else
    Value.Kind.all.filter fun k =>
      arms.any fun arm => arm.isOpen && arm.sites.all fun d => d.allows kinds k
  arms.flatMap fun arm =>
    if arm.isOpen then arm.sites.map fun d => {d with grouped := some union}
    else arm.sites

-- No sample means the initial reading. It includes unconditional sites
-- and neither arm of a condition, including an explicit else.
mutual
  def resolve (kinds : Kinds) (sample : Option (Gate → Bool)) : Part → List Site
    | .site d => [d]
    | .cond g a b => match sample with
      | none => []
      | some test => if g.all test then resolve kinds sample a else resolve kinds sample b
    | .allOf ps => together kinds sample ps
    | .anyOf bs | .oneOf bs => group kinds (bs.any (·.1.isSome)) (armsAt kinds sample bs)
  def together (kinds : Kinds) (sample : Option (Gate → Bool)) : List Part → List Site
    | [] => []
    | p :: ps => resolve kinds sample p ++ together kinds sample ps
  def armsAt (kinds : Kinds) (sample : Option (Gate → Bool)) : List (Option Gate × Part) → List Arm
    | [] => []
    | (g,p) :: ps =>
      let rest := armsAt kinds sample ps
      if g.all (fun h => sample.any (· h)) then
        ⟨g.isNone,resolve kinds sample p⟩ :: rest
      else rest
end

-- Child edges extend the occurrence rank even on a recursive return.
-- Repeated items share a declaration rank. Their data indices order firings.
def graph (b : Blueprint) (plans : Plans) (kinds : Kinds) :
    Schema Nat Site where
  roots := [.direct [] []]
  allows := Site.allows kinds
  sharedEdge := Site.shared
  rank := some Site.precedence
  position := some Site.rank
  properties d := (((b.lookup d.ptr).map Node.properties).getD []).zipIdx.map fun ((k,p),i) =>
    (k,d.child p i)
  items d i := (b.lookup d.ptr).toList.flatMap fun n =>
    (n.items i).map fun p => d.child p (if i < n.initial.length then i else 0)
  expand r p d :=
    resolve kinds (some (fun g => g r p)) (under d.rank d.scope (expression plans d.ptr))

end Parts
end Checks.Blueprint.Contract
