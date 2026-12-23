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

-- Materialize each intermediate union, before traversing it for the
-- next claim. No change to the mask, claim order or input readings.
def wave (a : Model) (t : State) : State :=
  let m := a.attached t.2
  let writes := Tree.formulas m t.1.1 ++ Tree.injections m t.1.1
  let parts := a.distribute t writes
  let proposal := parts.1
  let keys := (m.frame t.1.1.shape).keys
  let join := (keys.map (Joint.claim m t.1)).foldr (fun v w => cache t (fill v w)) none
  let tree := cache t (fill (Routes.adapt (Combined.lock m t.1 keys) join proposal) proposal)
  a.advance t tree (a.proposedExtras t writes tree parts.2)

theorem wave_eq (a : Model) (t : State) : wave a t = a.wave t := by
  unfold wave
  rw [cache_eq]
  rfl

#print axioms wave_eq

#print axioms save_eq
#print axioms saveWith_eq
#print axioms saveFor_eq

end Checks.Blueprint.Contract.Memo
