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

-- A union widens the field's input, never an individual arm's child edges.
structure GroupKinds where
  accepted : List Value.Kind
  containers : List Value.Kind
  deriving DecidableEq

structure Site where
  ptr : Addr
  rank : List Nat
  scope : Scope
  -- Only for a contribution inside an open group at this address.
  grouped : Option GroupKinds := none
  deriving DecidableEq

def Site.direct (ptr : Addr) (rank : List Nat) : Site := ⟨ptr,rank,.regular,none⟩

def Site.allows (localKinds : Addr → List Value.Kind) (d : Site) (k : Value.Kind) :=
  ((d.grouped.map GroupKinds.accepted).getD (localKinds d.ptr)).contains k

def Site.carries (d : Site) (k : Value.Kind) :=
  d.grouped.all fun g => g.containers.contains k

def Site.widen (accepted containers : List Value.Kind) (d : Site) :=
  {d with grouped := some ⟨accepted,containers.filter d.carries⟩}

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

def guardAll (gs : List Gate) : Gate := fun r p => gs.all (fun g => g r p)

def block (b : Blueprint) (plugin : Option Validator) (doc : Data)
    (gate : Addr → Option Gate) (object : Part → Bool)
    (sub : Addr → Build Part) (p : Addr) : Build Part := do
  let some n := b.lookup p | throw (pointer p ++ " missing declaration")
  let .obj pairs := n.source | throw (pointer p ++ " expected object")
  -- A guard on a fragment controls all its contributions. Field guards
  -- are tested separately by Schema.select at the child address.
  let qualify := fun (bare : Bool) r a part =>
    match guards b gate a with
    | [] => (none,under r (if bare then .sharedOpen else .regular) part)
    | gs => (some (guardAll gs),under r .regular part)
  let component := fun r a => (fun part => guarded (qualify false r a part)) <$> sub a
  let mut parts : List Part := [.site (.direct p [])]
  for (k,v) in pairs do
    let q := p ++ [.key k]
    match k,v with
    | "if",_ =>
      if (n.source.get "then").isSome || (n.source.get "else").isSome then
        let some g ← liftM (condition plugin doc p) | continue
        let arm := fun key => if (n.source.get key).isSome then
          component [2,if key == "then" then 0 else 1] (p ++ [.key key])
          else pure (.allOf [])
        parts := .cond (some g) (← arm "then") (← arm "else") :: parts
    | "allOf",.arr xs =>
      let ps ← (children q xs).zipIdx.mapM fun (a,i) => component [1,i] a
      parts := .allOf ps :: parts
    | "anyOf",.arr xs | "oneOf",.arr xs =>
      let ps ← (children q xs).mapM fun a => do return (a,← sub a)
      let rank := if k == "oneOf" then 3 else 4
      let tagged ← if (Tags.name n.source).isSome then liftM (Tags.group b gate object q ps)
        else pure (ps.map (none,·))
      let choices := tagged.zipIdx.map fun ((tag,a,part),i) =>
        let arm := qualify tag.isNone [rank,i] a part
        match tag with
        | none => arm
        | some g => (some g,guarded arm)
      parts := (if k == "oneOf" then .oneOf choices else .anyOf choices) :: parts
    | _,_ => pure ()
  return .allOf parts.reverse

-- Reuse plans by source address. No occurrence readings enter the cache.
-- Only in-place edges consume this syntax bound. Child edges stay in b.
def plan (b : Blueprint) (plugin : Option Validator) (doc : Data)
    (gate : Addr → Option Gate) (object : Part → Bool) : Nat → Addr → Build Part
  | 0,p => throw (pointer p ++ " cyclic in-place expansion outside contract")
  | fuel+1,p => do
    if let some part := (← get).lookup p then return part
    let some n := b.lookup p | throw (pointer p ++ " missing declaration")
    let chunks ← n.sites.mapM (block b plugin doc gate object (plan b plugin doc gate object fuel))
    let planned : Part := .allOf chunks
    modify fun known => (p,planned) :: known
    return planned

def expression (plans : Plans) (p : Addr) : Part :=
  (plans.lookup p).getD (.allOf [])

abbrev Kinds := Addr → List Value.Kind

-- A group's mode depends on its declarations, before sampling any guard.
-- A group's selection and its admissible child edges are independent.
structure Arm where
  isOpen : Bool
  sites : List Site

def group (kinds : Kinds) (selective : Bool) (arms : List Arm) : List Site :=
  let union := if selective then Value.Kind.all else
    Value.Kind.all.filter fun k =>
      arms.any fun arm => arm.isOpen && arm.sites.all fun d => d.allows kinds k
  arms.flatMap fun arm =>
    if arm.isOpen then
      let containers := [Value.Kind.object,.array].filter fun k =>
        arm.sites.all fun d => d.allows kinds k
      arm.sites.map (Site.widen union containers)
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

-- Only a branch able to declare object children before the first guard
-- can supply a discriminator. This uses the same type algebra as the field.
def preparePlans (b : Blueprint) (plugin : Option Validator) (doc : Data)
    (gate : Addr → Option Gate) (kinds : Kinds) : Result Plans := do
  let object := fun arm => (resolve kinds none arm).all fun d => d.allows kinds .object
  let visit := plan b plugin doc gate object b.length
  let (_,plans) ← (b.forM fun (p,_) => do let _ ← visit p; pure ()).run []
  return plans

-- Check the source before enumerating edges or counting competitors.
def owner (b : Blueprint) (d : Site) (k : Value.Kind) :=
  if d.carries k then b.lookup d.ptr else none

-- Child edges extend the occurrence rank even on a recursive return.
-- Repeated items share a declaration rank. Their data indices order firings.
def graph (b : Blueprint) (plans : Plans) (kinds : Kinds) :
    Schema Nat Site where
  roots := [.direct [] []]
  allows := Site.allows kinds
  sharedEdge := Site.shared
  rank := some Site.precedence
  position := some Site.rank
  properties d := (((owner b d .object).map Node.properties).getD []).zipIdx.map fun ((k,p),i) =>
    (k,d.child p i)
  items d i := (owner b d .array).toList.flatMap fun n =>
    (n.items i).map fun p => d.child p (if i < n.initial.length then i else 0)
  expand r p d :=
    resolve kinds (some (fun g => g r p)) (under d.rank d.scope (expression plans d.ptr))

end Parts
end Checks.Blueprint.Contract
