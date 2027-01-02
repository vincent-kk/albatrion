import Checks.Blueprint.Contract.Bind

namespace Checks.Blueprint.Contract.Memo

open Wave.Algebra Wave.Algebra.Value.Path Wave.StepWave Wave.StepWave.Form

-- A lookup on a functional object can otherwise replay earlier waves.
-- Keep the original function for every key outside the materialized list.
structure Cache (α : Type) where
  get : String → α

@[noinline] def tabulate {α : Type} (keys : List String) (f : String → α) : Cache α :=
  let table := keys.map fun k => (k,f k)
  ⟨fun k => match table.lookup k with
    | some v => v
    | none => f k⟩

theorem tabulate_eq {α : Type} (keys : List String) (f : String → α) :
    (tabulate keys f).get = f := by
  funext k
  induction keys with
  | nil => rfl
  | cons j keys ih =>
    by_cases same : k = j
    · subst j; simp [tabulate]
    · simpa [tabulate,List.lookup,show (k == j) = false by simp [same]] using ih

def force (keys : List String) (o : Object String (Value Nat)) :=
  Object.ofRead (tabulate keys o.read).get (by
    rw [tabulate_eq]
    simpa only [Object.isSome_read] using o.finite)

theorem force_eq (keys : List String) (o : Object String (Value Nat)) :
    force keys o = o := by
  apply Object.ext
  intro k
  rw [force,Object.read_ofRead,tabulate_eq]

-- Force nested fields as well. A moved object can otherwise retain
-- chains of unevaluated reads into every earlier position.
def deep (keys : List String) : Nat → Value Nat → Value Nat
  | 0,v => v
  | n+1,.array a =>
    .array (Wave.Algebra.Array.ofItems (a.items.map (Option.map (deep keys n))))
  | n+1,.object o =>
    let mapped : Object String (Value Nat) :=
      ⟨o.toDomain, fun k h => deep keys n (o.value k h)⟩
    .object (force keys mapped)
  | _+1,v => v

theorem deep_eq (ks : List String) (n : Nat) : deep ks n = id := by
  induction n with
  | zero => funext v; rfl
  | succ n ih =>
    funext v
    cases v <;> simp [deep,ih,force_eq]

def cache (s : State) (v : Tree.Raw Nat) :=
  v.map (deep (Supply.keyNames s.1.1.shape) (Schema.depthOf s.1.1.shape))

theorem cache_eq (s : State) : cache s = id := by
  funext v
  simp [cache,deep_eq]

-- A hidden array can still have an original. Tabulating only active
-- names leaves that original behind a chain of earlier reads. Reuse the
-- host's key cover for the stored root, keeping the active depth and
-- observation keys. The fallback in tabulate handles any missing name.
def saveWith (names : List String) (t : State) : State :=
  let s := t.1.1
  let paths := Schema.pathsOf s.shape
  let ks := paths.map Address.key
  (({s with
      root := s.root.map (deep names (Schema.depthOf s.shape))
      held := (tabulate ks s.held).get
      lastF := (tabulate ks s.lastF).get
      lastH := (tabulate ks s.lastH).get},t.1.2),t.2)

theorem saveWith_eq (names : List String) (t : State) : saveWith names t = t := by
  simp [saveWith,deep_eq,tabulate_eq]

def save (t : State) := saveWith (Supply.keyNames t.1.1.shape) t

theorem save_eq (t : State) : save t = t := saveWith_eq _ t

def saveFor (a : Model) (t : State) :=
  match a.output with
  | some policy => saveWith policy.keys t
  | none => save t

theorem saveFor_eq (a : Model) (t : State) : saveFor a t = t := by
  unfold saveFor
  split <;> simp only [saveWith_eq,save_eq]

local instance : DecidableEq Step := Schema.eqStep
open Wave.StepWave.Tree.Protection
open Wave.Algebra.Value.Protection
open Wave.StepWave.Activity.Extras.Nested (prune)

open Wave.StepWave.Tree (Addr Raw)
open Schema (depthOf pathsOf)

-- A terminal can own previously protected descendants. Force the
-- parent data only at current sites. Every other lookup falls back.
def entry (a : Model) (t : State) (p : Addr) : Object String (Value Nat) × List (Raw Nat) :=
  let shape := t.1.1.shape
  let keys := (a.output.map Output.Policy.keys).getD (Supply.keyNames shape)
  let forceValue := deep keys (depthOf shape)
  let obj := Value.fields (some (forceValue (.object (t.2 p))))
  (obj,(List.range (positions (read? t.1.1.root p).join).length).map fun i =>
    (t.2.slot p i).map forceValue)

def materialize (a : Model) (t : State) : State :=
  let table := (pathsOf t.1.1.shape).map fun p => (p,entry a t p)
  (t.1,⟨fun p => match table.lookup p with | some e => e.1 | none => t.2 p,
    fun p i => match table.lookup p with
      | some e => if i < e.2.length then e.2[i]?.join else t.2.slot p i
      | none => t.2.slot p i⟩)

theorem found {E : Type} (ps : List Addr) (f : Addr → E) (p : Addr) (e : E)
    (hit : (ps.map fun q => (q,f q)).lookup p = some e) : e = f p := by
  induction ps with
  | nil => simp at hit
  | cons q ps ih =>
    by_cases same : p = q
    · subst q; simpa using hit.symm
    · have ne : (p == q) = false := by simp [same]
      simp only [List.map_cons,List.lookup,ne] at hit
      exact ih hit

theorem materialize_eq (a : Model) (t : State) : materialize a t = t := by
  refine Prod.ext rfl ?_
  apply Activity.Extras.Nested.Data.ext
  · intro p
    simp only [materialize]
    split
    · rename_i e h
      rw [found _ _ _ _ h]
      simp [entry,Value.fields,Memo.deep_eq]
    · rfl
  · intro p i
    simp only [materialize]
    split
    · rename_i e h
      rw [found _ _ _ _ h]
      split
      · rename_i lt
        simp only [entry,List.length_map,List.length_range] at lt
        simp [entry,Memo.deep_eq,lt]
      · rfl
    · rfl

#print axioms materialize_eq

-- Materialize each intermediate union, before traversing it for the
-- next claim. No change to the mask, claim order or input readings.
def wave (a : Model) (t : State) : State :=
  let m := a.attached t.2
  let ws := a.requests t
  let parts := a.tracked t ws
  let keys := (m.frame t.1.1.shape).keys
  let join := (keys.map (Joint.claim m t.1)).foldr (fun v w => cache t (fill v w)) none
  let tree := cache t (fill (Routes.adapt (Combined.lock m t.1 keys) join parts.1.1) parts.1.1)
  let proposal := a.proposal t ws tree parts.1.2
  a.advance t parts.2 proposal.1 proposal.2

theorem wave_eq (a : Model) (t : State) : wave a t = a.wave t := by
  unfold wave
  rw [cache_eq]
  rfl

#print axioms wave_eq

#print axioms save_eq
#print axioms saveWith_eq
#print axioms saveFor_eq

end Checks.Blueprint.Contract.Memo
