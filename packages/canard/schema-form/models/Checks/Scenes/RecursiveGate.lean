import Wave.Schema.Controls.Basic
import Wave.Schema.Graph.Storage
import Checks.Schema.Field
import Wave.Schema.Lifecycle.Laws
import Wave.Recurrence.Settlement.Laws

namespace Checks.Scenes.RecursiveGate

open Wave.Algebra Wave.Algebra.Value.Path Wave.Schema Wave.Schema.Controls
open Wave.Recurrence.Settlement Wave.Schema.Graph

abbrev Raw := Option (Value Nat)

def one : Raw := some (.number 1)
def number (raw : Raw) := numericReading Checks.Schema.Field.numeric raw
def enabled (row : Raw) := number ((Value.fields row).read "on") == some 1

-- A local context is a row (true) or its terminal on (false), paired
-- with its incoming raw value. A new row has no binding yet. The gate
-- never consumes a default computed in this same evaluation.
def children (x : Bool × Raw) : Object Step (Bool × Raw) :=
  Object.ofRead (fun k => if x.1 then match k with
    | .key name =>
      if name = "on" then some (false, (Value.fields x.2).read name)
      else if name = "next" ∧ enabled x.2 then some (true, (Value.fields x.2).read name)
      else none
    | .index _ => none
  else none) (by
    refine ⟨[.key "on", .key "next"], ?_⟩
    rintro (name | i) out
    · simp at out
      simp [out.1, out.2]
    · simp)

theorem each_finite (raw : Raw) : FiniteBelow children (true, raw) := by
  have descend : ∀ x k y, (children x).read k = some y →
      read? x.2 [k] = some y.2 := by
    rintro ⟨row, v⟩ (name | i) y h
    · cases row <;> simp [children] at h
      split at h
      · cases h; rfl
      · split at h
        · cases h; rfl
        · contradiction
    · simp [children] at h
  apply (finite_iff_absent children (true, raw) Prod.snd descend).mpr
  rintro p ⟨row, v⟩ _ hv
  change v = none at hv
  subst v
  rw [finite_iff_children]
  rintro (name | i) y edge
  · cases row <;> simp [children, show enabled none = false from rfl] at edge
    rw [← edge.2, finite_iff_children]
    simp [children]
  · simp [children] at edge

-- n is the number of rows already supplied, before this evaluation.
def chain : Nat → Raw
  | 0 => none
  | n + 1 => some (Value.object ((Object.empty.write "on" one).write "next" (chain n)))

def path (d : Nat) := List.replicate d (Step.key "next")

theorem chain_on (n : Nat) :
    (Value.fields (chain (n + 1))).read "on" = one := rfl

theorem chain_next (n : Nat) :
    (Value.fields (chain (n + 1))).read "next" = chain n := by
  simp [chain, Value.fields]

theorem rows (n d : Nat) :
    follow children (true, chain n) (path d) =
      if d ≤ n then some (true, chain (n - d)) else none := by
  induction d generalizing n with
  | zero => rfl
  | succ d ih =>
    cases n with
    | zero => rfl
    | succ n =>
      have edge : (children (true, chain (n + 1))).read (.key "next") =
          some (true, chain n) := by
        simp [children, show enabled (chain (n + 1)) = true from rfl, chain_next]
      rw [show path (d + 1) = .key "next" :: path d from List.replicate_succ,
        follow, edge, Option.bind_some, ih]
      simp

theorem at_depth (n d : Nat) :
    read? (chain n) (path d ++ [.key "on"]) =
      some (if d < n then one else none) := by
  induction d generalizing n with
  | zero => cases n <;> rfl
  | succ d ih =>
    rw [show path (d + 1) = .key "next" :: path d from List.replicate_succ,
      List.cons_append, read?]
    cases n with
    | zero =>
      have absent : (Value.fields (chain 0)).read "next" = chain 0 := rfl
      rw [absent, ih]
      rfl
    | succ n => simp [chain_next, ih]

-- The row at n is being admitted for the first time. No earlier
-- admitted row has an empty on, and no later row exists.
theorem frontier (n d : Nat) :
    ((follow children (true, chain n) (path d)).isSome = true ∧
      (read? (chain n) (path d ++ [.key "on"])).join = none) ↔ d = n := by
  rw [rows, at_depth]
  by_cases lt : d < n <;> by_cases le : d ≤ n <;> simp [lt, le, one] <;> omega

theorem set_last (n : Nat) :
    write (chain n) (path n ++ [.key "on"])
      (Lifecycle.start Checks.Schema.Field.numeric true one none) = chain (n + 1) := by
  induction n with
  | zero =>
    change some (Value.object (Object.empty.write "on" one)) =
      some (Value.object ((Object.empty.write "on" one).write "next" none))
    exact congrArg (fun o => some (Value.object o))
      (Object.write_read (Object.empty.write "on" one) "next").symm
  | succ n ih =>
    rw [show path (n + 1) = .key "next" :: path n from List.replicate_succ,
      List.cons_append, write, Value.Path.modify]
    dsimp only
    rw [chain_next]
    unfold write at ih
    rw [ih]
    simp only [chain, Value.fields, Object.write_write]

theorem init :
    let empty : Raw := some (Value.object Object.empty)
    enabled empty = false ∧
      write empty [.key "on"] (Lifecycle.start Checks.Schema.Field.numeric true one none) =
        chain 1 := ⟨rfl, set_last 0⟩

theorem no_repeat (n m : Nat) (lt : n < m) : chain n ≠ chain m := by
  intro eq
  have read := congrArg (fun raw => read? raw (path n ++ [.key "on"])) eq
  simp [at_depth, lt, one] at read

theorem grows :
    Diverges (fun n => chain (n + 1)) ∧
      ∀ n p : Nat, 0 < p → chain (n + 1 + p) ≠ chain (n + 1) :=
  ⟨fun n => Ne.symm (no_repeat _ _ (by omega)),
    fun n p hp => Ne.symm (no_repeat _ _ (by omega))⟩

-- The earlier structure came from the evaluation before the current
-- defaults were supplied. Exactly the fresh row receives an on.
theorem new_row (n d : Nat) :
    (follow children (true, chain n) (path d) = none ∧
      (follow children (true, chain (n + 1)) (path d)).isSome = true) ↔ d = n + 1 := by
  rw [rows, rows]
  by_cases a : d ≤ n <;> by_cases b : d ≤ n + 1 <;> simp [a, b] <;> omega

def closed : Raw :=
  some (Value.object (Object.empty.write "on" (some (.number 0))))

theorem already_closed :
    let raw := (Value.fields closed).read "on"
    Lifecycle.start Checks.Schema.Field.numeric true one raw = raw ∧
      enabled closed = false ∧
      (∀ d, follow children (true, closed) (path (d + 1)) = none) := by
  refine ⟨rfl, rfl, fun d => ?_⟩
  rw [show path (d + 1) = .key "next" :: path d from List.replicate_succ, follow]
  rfl

-- A list describes all fresh rows once, in arbitrary order. Every
-- default sees the same pre-entry original. Continued rows get no offer.
def shown (raw : Raw) (d : Nat) :=
  (follow children (true, raw) (path d)).isSome

def supplies (before : Nat → Bool) (raw next : Raw) : Prop :=
  ∃ ds : List Nat, ds.Nodup ∧
    (∀ d, d ∈ ds ↔ before d = false ∧ shown raw d = true) ∧
    next = ds.foldl (fun acc d =>
      let p := path d ++ [.key "on"]
      write acc p (Lifecycle.start Checks.Schema.Field.numeric true one (read? raw p).join)) raw

theorem single (before : Nat → Bool) (raw next : Raw) (n : Nat)
    (only : ∀ d, before d = false ∧ shown raw d = true ↔ d = n) :
    supplies before raw next ↔
      let p := path n ++ [.key "on"]
      next = write raw p (Lifecycle.start Checks.Schema.Field.numeric true one (read? raw p).join) := by
  constructor
  · rintro ⟨ds, unique, found, eq⟩
    have mem (d) : d ∈ ds ↔ d = n := (found d).trans (only d)
    have single : ds = [n] := by
      cases ds with
      | nil => simp at mem
      | cons a ds =>
        have ha := (mem a).mp List.mem_cons_self
        subst a
        cases ds with
        | nil => rfl
        | cons b ds =>
          have hb := (mem b).mp (List.mem_cons_of_mem _ List.mem_cons_self)
          subst b
          simp at unique
    rw [single] at eq
    exact eq
  · intro eq
    exact ⟨[n], by simp, fun d => by simp [only], eq⟩

theorem unchanged (raw next : Raw) :
    supplies (shown raw) raw next ↔ next = raw := by
  constructor
  · rintro ⟨ds, _, mem, eq⟩
    cases ds with
    | nil => exact eq
    | cons a ds =>
      obtain ⟨off, on⟩ := (mem a).mp List.mem_cons_self
      exact False.elim (Bool.false_ne_true (off.symm.trans on))
  · intro eq
    exact ⟨[], by simp, fun d => by simp, eq⟩

def empty : Raw := some (Value.object Object.empty)

theorem initial_open (next : Raw) :
    supplies (fun _ => false) empty next ↔ next = chain 1 := by
  rw [single _ _ _ 0 (by
    intro d
    cases d with
    | zero => exact iff_of_true ⟨rfl, rfl⟩ rfl
    | succ d =>
      rw [shown, show path (d + 1) = .key "next" :: path d from List.replicate_succ]
      exact iff_of_false (fun h => Bool.false_ne_true h.2) (by omega))]
  exact iff_of_eq (congrArg (next = ·) init.2)

theorem initial_closed (next : Raw) :
    supplies (fun _ => false) closed next ↔ next = closed := by
  rw [single _ _ _ 0 (by
    intro d
    cases d with
    | zero => exact iff_of_true ⟨rfl, rfl⟩ rfl
    | succ d =>
      rw [shown, already_closed.2.2 d]
      exact iff_of_false (fun h => Bool.false_ne_true h.2) (by omega))]
  change next = some (.object ((Object.empty.write "on" (some (.number 0))).write
    "on" (some (.number 0)))) ↔ next = closed
  rw [Object.write_write]
  rfl

theorem advancement (n : Nat) (next : Raw) :
    supplies (shown (chain n)) (chain (n+1)) next ↔ next = chain (n+2) := by
  rw [single _ _ _ (n+1) (by
    intro d
    simpa [shown] using new_row n d)]
  dsimp only
  rw [at_depth, ite_eq_right (Nat.lt_irrefl _)]
  exact iff_of_eq (congrArg (next = ·) (set_last (n+1)))

theorem initial_shape : shown empty = shown (chain 0) := by
  funext d
  cases d with
  | zero => rfl
  | succ d =>
    rw [shown, shown, show path (d+1) = .key "next" :: path d from List.replicate_succ]
    rfl

theorem realized :
    (supplies (fun _ => false) empty (chain 1) ∧
      ∀ n, supplies (shown (if n = 0 then empty else chain (n-1+1))) (chain (n+1)) (chain (n+2))) ∧
    (supplies (fun _ => false) closed closed ∧ supplies (shown closed) closed closed) := by
  refine ⟨⟨(initial_open _).mpr rfl, fun n => ?_⟩,
    (initial_closed _).mpr rfl, (unchanged _ _).mpr rfl⟩
  have same : shown (if n = 0 then empty else chain (n-1+1)) = shown (chain n) := by
    cases n with
    | zero => exact initial_shape
    | succ n => rfl
  rw [same]
  exact (advancement n _).mpr rfl

-- Wave zero is the result of supplying the initial fields. The same
-- entry relation is used at initialization and after every evaluation.
theorem forced (input : Raw) (s : Nat → Raw)
    (start : supplies (fun _ => false) input (s 0))
    (step : ∀ n, supplies (shown (if n = 0 then input else s (n-1))) (s n) (s (n+1))) :
    (input = empty → ∀ n, s n = chain (n+1)) ∧
    (input = closed → ∀ n, s n = closed) := by
  constructor
  · rintro rfl
    have first := (initial_open _).mp start
    have pair (n : Nat) : shown (if n = 0 then empty else s (n-1)) = shown (chain n) ∧
        s n = chain (n+1) := by
      induction n with
      | zero => exact ⟨initial_shape, first⟩
      | succ n ih =>
        have h := step n
        rw [ih.1, ih.2] at h
        exact ⟨by simp [ih.2], (advancement n _).mp h⟩
    exact fun n => (pair n).2
  · rintro rfl
    have first := (initial_closed _).mp start
    intro n
    induction n using Nat.strongRecOn with
    | ind n ih =>
      cases n with
      | zero => exact first
      | succ n =>
        have h := step n
        have old : (if n = 0 then closed else s (n-1)) = closed := by
          split
          · rfl
          · exact ih _ (by omega)
        rw [old, ih n (by omega)] at h
        exact (unchanged _ _).mp h

#print axioms initial_shape
#print axioms realized
#print axioms single
#print axioms unchanged
#print axioms initial_open
#print axioms initial_closed
#print axioms advancement
#print axioms forced
#print axioms new_row
#print axioms already_closed
#print axioms init
#print axioms frontier
#print axioms set_last
#print axioms no_repeat
#print axioms grows
#print axioms each_finite
#print axioms chain_on
#print axioms chain_next
#print axioms rows
#print axioms at_depth

-- Five states, with no unbounded search for the next depth.
#eval IO.println <| Id.run do
  let cell := fun (s : Raw) (d : Nat) =>
    let val := number (read? s (path d ++ [.key "on"])).join
    (val.map toString).getD "-"
  let next := fun (s : Raw) (d : Nat) =>
    if (follow children (true, s) (path d)).isSome then "yes" else "no"
  let row := fun xs => "| " ++ String.intercalate " | " xs ++ " |"
  let head := ["wave", "A on", "A next.on", "A next.next.on", "A new depth",
    "A appears", "B on", "B next appears"]
  let mut table := [row head, row (head.map fun _ => "---")]
  for n in List.range 5 do
    let s := chain (n + 1)
    table := table ++ [row [toString n, cell s 0, cell s 1, cell s 2,
      toString (n + 1), next s (n + 1), cell closed 0, next closed 1]]
  return String.intercalate "\n" table

end Checks.Scenes.RecursiveGate
