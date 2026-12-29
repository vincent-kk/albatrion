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
  deriving DecidableEq

def Site.direct (ptr : Addr) (rank : List Nat) : Site := ⟨ptr,rank,.regular⟩

def Site.offers (d : Site) := d.scope != .sharedOpen

-- Each data edge starts a new comparison. Expanding the same edge through
-- a reference or a fragment preserves its eligibility at this address.
def Site.child (d : Site) (ptr : Addr) (i : Nat) : Site :=
  ⟨ptr,d.rank ++ [0,i],if d.scope == .regular then .regular else .soleOpen⟩

def Site.shared (d : Site) : Site :=
  if d.scope == .soleOpen then {d with scope := .sharedOpen} else d

def Site.under (base : List Nat) (scope : Scope) (s : Site) : Site :=
  ⟨s.ptr,base ++ s.rank,if s.scope == .regular then scope else s.scope⟩

-- Data edges contribute depth to precedence. Fragment edges retain their order.
def Site.precedence (s : Site) := pairs s.rank
where
  pairs : List Nat → List Nat
    | k :: i :: rest => k :: (if k = 0 then 0 else i) :: pairs rest
    | rest => rest

namespace Parts

abbrev Part := Fragments.Part Gate Site
abbrev Plans := List (Addr × Part)
-- The second projection contains only declarations available before
-- sampling any guard. Active controls constrain presence after this read.
abbrev Planned := Part × List Site
abbrev Build := StateT (List (Addr × Planned)) (Except String)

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
  def choices (r : List Nat) : List (Gate × Part) → List (Gate × Part)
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

def block (b : Blueprint) (plugin : Option Validator) (doc : Data)
    (sub : Bool → List Nat → Addr → Build Planned) (p : Addr) : Build Planned := do
  let some n := b.lookup p | throw (pointer p ++ " missing declaration")
  let .obj pairs := n.source | throw (pointer p ++ " expected object")
  let mut parts : List Part := [.site (.direct p [])]
  let mut fixed : List (List Site) := [[.direct p []]]
  for (k,v) in pairs do
    let q := p ++ [.key k]
    match k,v with
    | "if",_ =>
      if (n.source.get "then").isSome || (n.source.get "else").isSome then
        let some g ← liftM (condition plugin doc p) | continue
        let arm := fun key => if (n.source.get key).isSome then
          Prod.fst <$> sub false [2,if key == "then" then 0 else 1] (p ++ [.key key])
          else pure (.allOf [])
        parts := .cond g (← arm "then") (← arm "else") :: parts
    | "allOf",.arr xs =>
      let ps ← (children q xs).zipIdx.mapM fun (a,i) => sub false [1,i] a
      parts := .allOf (ps.map Prod.fst) :: parts
      fixed := (ps.flatMap Prod.snd) :: fixed
    | "anyOf",.arr xs | "oneOf",.arr xs =>
      let ps := children q xs
      let tagged := (Tags.name n.source).isSome
      let guards ← if tagged then liftM (Tags.group b q ps)
        else pure (ps.map fun a => ((fun _ _ => true : Gate),a))
      let branches ← guards.zipIdx.mapM fun ((g,a),i) => do
        let (part,sites) ← sub (!tagged) [if k == "oneOf" then 3 else 4,i] a
        return ((g,part),if tagged then [] else sites)
      let choices := branches.map Prod.fst
      fixed := (branches.flatMap Prod.snd) :: fixed
      parts := (if k == "oneOf" then .oneOf choices else .anyOf choices) :: parts
    | _,_ => pure ()
  return (.allOf parts.reverse,fixed.reverse.flatten)

-- A fragment gate decides whether that fragment contributes anything.
-- The same syntax on a field edge is instead tested by Schema.select.
def guards (b : Blueprint) (gate : Addr → Option Gate) (p : Addr) :=
  ((b.lookup p).map Node.sites).getD [] |>.filterMap gate

def guardAll (gs : List Gate) : Gate := fun r p => gs.all (fun g => g r p)

-- Reuse plans by source address. No occurrence readings enter the cache.
-- Only in-place edges consume this syntax bound. Child edges stay in b.
def plan (b : Blueprint) (plugin : Option Validator) (doc : Data)
    (gate : Addr → Option Gate) : Nat → Addr → Build Planned
  | 0,p => throw (pointer p ++ " cyclic in-place expansion outside contract")
  | fuel+1,p => do
    if let some part := (← get).lookup p then return part
    let some n := b.lookup p | throw (pointer p ++ " missing declaration")
    let sub := fun bare r q => do
      let (localPart,sites) ← plan b plugin doc gate fuel q
      let gs := guards b gate q
      -- At the current address an open alternative already shares its
      -- owner's declaration. Its children will be counted independently.
      match gs with
      | [] =>
        let scope := if bare then Scope.sharedOpen else .regular
        pure (under r scope localPart,sites.map (Site.under r scope))
      | gs => pure (Fragments.Part.cond (guardAll gs) (under r .regular localPart) (.allOf []),[])
    let chunks ← n.sites.mapM (block b plugin doc sub)
    let planned : Planned := (.allOf (chunks.map Prod.fst),chunks.flatMap Prod.snd)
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

-- Child edges extend the occurrence rank even on a recursive return.
-- Repeated items share a declaration rank. Their data indices order firings.
def graph (b : Blueprint) (plans : Plans) (check : Raw Nat → Addr → Site → Bool) :
    Schema Nat Site where
  roots := [.direct [] []]
  sharedEdge := Site.shared
  rank := some Site.precedence
  position := some Site.rank
  properties d := (((b.lookup d.ptr).map Node.properties).getD []).zipIdx.map fun ((k,p),i) =>
    (k,d.child p i)
  items d i := (b.lookup d.ptr).toList.flatMap fun n =>
    (n.items i).map fun p => d.child p (if i < n.initial.length then i else 0)
  -- After selection the flat list no longer records which sites were
  -- guarded. Apply the occurrence scope while that boundary is visible.
  expand r p d :=
    (Fragments.compile (fun g => g r p) (check r p)
      (under d.rank d.scope (expression plans d.ptr))).sites

def schema (b : Blueprint) (plans : Plans) := graph b (lowered plans) (fun _ _ _ => true)

-- Lowering preserves every ordered list of contributions before ranking.
theorem sameGraph (b : Blueprint) (plans : Plans) (check : Raw Nat → Addr → Site → Bool) :
    schema b plans = graph b plans check := by
  unfold schema graph
  rw [loweredAt]
  congr 1
  funext r p d
  rw [underLower,ActiveBranches.sites,Fragments.independent _ _ (check r p)]

#print axioms sameGraph

end Parts
end Checks.Blueprint.Contract
