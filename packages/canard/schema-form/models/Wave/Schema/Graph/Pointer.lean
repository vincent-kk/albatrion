import Wave.Algebra.Value.Path.Laws
import Wave.Algebra.Array.Methods.Basic

namespace Wave.Schema.Graph.Pointer

open Wave.Algebra Wave.Algebra.Value.Path

-- The base resource and URI percent decoding are supplied by the host.
-- These are local JSON Pointer fragments, not paths in the form data.
def escape : List Char → List Char
  | [] => []
  | c :: cs =>
    if c = '~' then '~' :: '0' :: escape cs
    else if c = '/' then '~' :: '1' :: escape cs
    else c :: escape cs

def decode : List Char → Option (List Char)
  | [] => some []
  | c :: cs =>
    if c = '~' then match cs with
      | '0' :: rest => (decode rest).map ('~' :: ·)
      | '1' :: rest => (decode rest).map ('/' :: ·)
      | _ => none
    else (decode cs).map (c :: ·)

theorem token (cs : List Char) : decode (escape cs) = some cs := by
  induction cs with
  | nil => rfl
  | cons c cs ih =>
    by_cases tilde : c = '~'
    · subst c; simp [escape,decode,ih]
    by_cases slash : c = '/'
    · subst c; simp [escape,decode,ih]
    simp only [escape,ite_eq_right tilde,ite_eq_right slash]
    generalize escape cs = rest at *
    have reduce : decode (c :: rest) = (decode rest).map (c :: ·) := by
      cases rest with
      | nil => simp [decode,tilde]
      | cons d ds =>
        by_cases z : d = '0'
        · subst d; simp [decode,tilde]
        by_cases o : d = '1'
        · subst d; simp [decode,tilde]
        simp [decode,tilde,z,o]
    rw [reduce,ih]; rfl

def split : List Char → List (List Char)
  | [] => [[]]
  | c :: cs =>
    let parts := split cs
    if c = '/' then [] :: parts else (c :: parts.headD []) :: parts.tail

def parse (ref : String) : Option (List String) :=
  match ref.toList with
  | [] | ['#'] => some []
  | '#' :: '/' :: rest =>
    (split rest).mapM fun s => (decode s).map String.ofList
  | _ => none

def render : List String → List Char
  | [] => []
  | s :: ss => '/' :: escape s.toList ++ render ss

theorem last_token (cs : List Char) : split (escape cs) = [escape cs] := by
  induction cs with
  | nil => rfl
  | cons c cs ih =>
    by_cases t : c = '~'
    · subst c; simp [escape,split,ih]
    by_cases b : c = '/'
    · subst c; simp [escape,split,ih]
    simp [escape,split,ih,b,t]

theorem segments (s : String) (ss : List String) :
    split (escape s.toList ++ render ss) = (s :: ss).map (fun k => escape k.toList) := by
  induction ss generalizing s with
  | nil => simp [render,last_token]
  | cons a ss ih =>
    have part (cs rest : List Char) :
        split (escape cs ++ '/' :: rest) = escape cs :: split rest := by
      induction cs with
      | nil => simp [escape,split]
      | cons c cs h =>
        by_cases t : c = '~'
        · subst c; simp [escape,split,h]
        by_cases b : c = '/'
        · subst c; simp [escape,split,h]
        simp [escape,split,h,b,t]
    rw [render,List.cons_append,part,ih]
    rfl

theorem roundtrip (ss : List String) :
    parse (String.ofList ('#' :: render ss)) = some ss := by
  have tokens (xs : List String) :
      (xs.map (fun k => escape k.toList)).mapM (fun s => (decode s).map String.ofList) = some xs := by
    induction xs with
    | nil => rfl
    | cons a xs ih => simp [List.mapM_cons,token,ih]
  cases ss with
  | nil => rfl
  | cons a ss =>
    rw [parse,String.toList_ofList,render,List.cons_append]
    exact (congrArg (fun xs => xs.mapM (fun s => (decode s).map String.ofList))
      (segments a ss)).trans (tokens _)

def step {N : Type} (v : Value N) (s : String) : Option Step :=
  match v with
  | .object _ => some (.key s)
  | .array _ => match s.toList with
    | [] | '0' :: _ :: _ => none
    | chars =>
      if chars.all Char.isDigit then
        some (.index (chars.foldl (fun n c => 10 * n + (c.toNat - '0'.toNat)) 0))
      else none
  | _ => none

variable {N : Type} (doc : Value N)

def locate : Value N → List String → Option (List Step)
  | _, [] => some []
  | v, s :: ss => do
    let k ← step v s
    let w ← (read? (some v) [k]).join
    let rest ← locate w ss
    return k :: rest

-- 'schema' identifies allowed schema locations, so an annotation
-- containing a literal object cannot become a declaration by accident.
def resolve (schema : List Step → Bool) (ref : String) : Option (List Step) := do
  let tokens ← parse ref
  let p ← locate doc tokens
  if schema p then some p else none

theorem exists_at (ss : List String) (p : List Step) (ok : locate doc ss = some p) :
    p.length = ss.length ∧ ∃ v, (read? (some doc) p).join = some v := by
  induction ss generalizing p doc with
  | nil =>
    simp [locate] at ok
    subst p; exact ⟨rfl,doc,rfl⟩
  | cons s ss ih =>
    simp only [locate,Option.bind_eq_bind,Option.bind_eq_some_iff,Option.pure_def,Option.some.injEq] at ok
    obtain ⟨k,_,v,h,q,eq,rfl⟩ := ok
    obtain ⟨len,w,hw⟩ := ih v q eq
    refine ⟨by simp [len],w,?_⟩
    rw [show k :: q = [k] ++ q from rfl,read_join_append,h,hw]

theorem target (schema : List Step → Bool) (ref : String) (p : List Step) :
    resolve doc schema ref = some p ↔
      schema p = true ∧ ∃ tokens, parse ref = some tokens ∧ locate doc tokens = some p := by
  simp only [resolve,Option.bind_eq_bind,Option.bind_eq_some_iff]
  constructor
  · rintro ⟨ss,h,q,hit,e⟩
    split at e
    · obtain rfl := Option.some.inj e
      exact ⟨by assumption,ss,h,hit⟩
    · contradiction
  · rintro ⟨on,ss,h,hit⟩
    exact ⟨ss,h,p,hit,by rw [ite_eq_left on]⟩

#print axioms token
#print axioms last_token
#print axioms segments
#print axioms roundtrip
#print axioms exists_at
#print axioms target
end Wave.Schema.Graph.Pointer
