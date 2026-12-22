import Wave.StepWave.Engine

namespace Checks.Blueprint.WriteRoute

open Wave.Algebra Wave.Algebra.Value.Path Wave.StepWave.Tree

-- A compiler can fix an unambiguous coordinate immediately. An overloaded
-- numeric name is canonical and belongs to an object/array union. Use the
-- existing object-first convention when neither container is present.
inductive Token where
  | fixed (step : Step)
  | numeric (i : Nat)

variable {N : Type}

def select (v : Raw N) : Token → Step
  | .fixed s => s
  | .numeric i => match v with
    | some (.array _) => .index i
    | _ => .key (toString i)

def route (v : Raw N) : List Token → Addr
  | [] => []
  | t :: ts =>
    let s := select v t
    s :: route (read? v [s]).join ts

-- Freeze declarations and permissions, not the chosen coordinate.
-- All callbacks have already returned. The accumulator is the proposal
-- before protection. No callback, grant or structure evaluation occurs here.
abbrev Request (N : Type) := String × List Token × Raw N
abbrev Permit := String → Addr → Bool

def resolve (allow : Permit) (v : Raw N) (e : Request N) : Option (Change N) :=
  let p := route v e.2.1
  if allow e.1 p then some (p,e.2.2) else none

def put (allow : Permit) (v : Raw N) (e : Request N) : Raw N :=
  match resolve allow v e with
  | none => v
  | some (p,x) => write v p x

def run (allow : Permit) (v : Raw N) (es : List (Request N)) :=
  es.foldl (put allow) v

-- A proof witness only. Execution can use run without storing this list.
def resolved (allow : Permit) (v : Raw N) : List (Request N) → List (Change N)
  | [] => []
  | e :: es => match resolve allow v e with
    | none => resolved allow v es
    | some (p,x) => (p,x) :: resolved allow (write v p x) es

variable (allow : Permit) (v : Raw N) (es : List (Request N))

theorem replay : run allow v es = applyAll v (resolved allow v es) := by
  induction es generalizing v with
  | nil => rfl
  | cons e es ih =>
    change run allow (put allow v e) es = _
    rw [put,resolved]
    cases resolve allow v e with
    | none => exact ih _
    | some w => exact ih _

theorem authorized (e : Request N) (w : Change N)
    (sent : resolve allow v e = some w) : allow e.1 w.1 = true := by
  simp only [resolve] at sent
  split at sent
  · cases sent; assumption
  · contradiction

theorem fixed (p : Addr) : route v (p.map Token.fixed) = p := by
  induction p generalizing v with
  | nil => rfl
  | cons s ss ih => simp [route,select,ih]

-- Any ordered stream of admitted typed writes has the original semantics.
theorem unchanged (ws : List (Change N)) (source : String)
    (ok : ∀ w ∈ ws, allow source w.1 = true) :
    run allow v (ws.map fun w => (source,w.1.map Token.fixed,w.2)) = applyAll v ws := by
  induction ws generalizing v with
  | nil => rfl
  | cons w ws ih =>
    have yes := ok w (by simp)
    simp only [List.map_cons,run,List.foldl_cons,put,resolve,fixed,yes,ite_true]
    exact ih _ (fun z hz => ok z (by simp [hz]))

-- No new read-after-write law is needed. A missing array position
-- still blocks descent, even when the destination is permitted.
theorem roundtrip (e : Request N) (p : Addr) (x prior : Raw N)
    (sent : resolve allow v e = some (p,x)) (slot : read? v p = some prior) :
    read? (put allow v e) p = some x := by
  rw [put,sent]
  exact read?_write _ _ _ _ slot

theorem length (a : Wave.Algebra.Array (Value N)) (i : Nat) (ts : List Token)
    (s : String) (x : Raw N) :
    (positions (put allow (some (.array a)) (s,.numeric i :: ts,x))).length = a.length := by
  by_cases h : allow s (route (some (.array a)) (.numeric i :: ts)) = true
  · simp only [put,resolve,h,ite_true]
    simp only [route,select,write]
    exact length_modify_index (some (.array a)) _ (fun _ => x) i
  · simp only [put,resolve,ite_eq_right h,positions_array]

-- A fixed prefix reaches the just-written parent at any depth.
theorem afterParent (p : Addr) (prior x : Raw N) (slot : read? v p = some prior)
    (ts : List Token) :
    route (write v p x) (p.map Token.fixed ++ ts) = p ++ route x ts := by
  have follow (r : Raw N) (q : Addr) :
      route r (q.map Token.fixed ++ ts) = q ++ route (read? r q).join ts := by
    induction q generalizing r with
    | nil => rfl
    | cons s q ih =>
      simp only [List.map_cons,List.cons_append,route,select,ih]
      rw [← read_join_append]
      rfl
  rw [follow,read?_write _ _ _ _ slot]
  rfl

-- The value and the external name alone cannot distinguish two schema
-- requirements at an absent parent. A fixed coordinate already suffices.
theorem absent (x : Raw Nat) :
    let yes : Permit := fun _ _ => true
    let apply := fun t => put yes none ("s",[t],x)
    apply (.fixed (.key "0")) = some (.object (Object.empty.write "0" x)) ∧
    apply (.fixed (.index 0)) = some (.array (Wave.Algebra.Array.ofObject 0 Object.empty)) ∧
    apply (.numeric 0) = apply (.fixed (.key "0")) :=
  ⟨rfl,rfl,rfl⟩

-- Distinct effects, including deletion, rule out a common value-only
-- implementation even if it need not expose the resolved address.
theorem distinct (x : Raw Nat) :
    let yes : Permit := fun _ _ => true
    put yes none ("s",[.fixed (.key "0")],x) ≠
    put yes none ("s",[.fixed (.index 0)],x) := by
  intro yes eq
  exact (by decide : some Value.Kind.object ≠ some Value.Kind.array)
    (congrArg (Option.map Value.kind) eq)

#print axioms absent
#print axioms distinct
#print axioms replay
#print axioms authorized
#print axioms fixed
#print axioms unchanged
#print axioms roundtrip
#print axioms length
#print axioms afterParent

end Checks.Blueprint.WriteRoute
