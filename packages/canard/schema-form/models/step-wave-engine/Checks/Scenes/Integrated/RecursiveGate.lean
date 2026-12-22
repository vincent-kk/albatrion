import Checks.Scenes.RecursiveGate
import Checks.Schema.Graph.Frontier

namespace Checks.Scenes.RecursiveGate

open Wave.Algebra Wave.Algebra.Value.Path Wave.Recurrence.Settlement Wave.Schema.Graph

-- No recursive traversal inside a local comparison.
def keys (x : Bool × Raw) : List Step :=
  if x.1 then
    if enabled x.2 then [.key "on", .key "next"] else [.key "on"]
  else []

theorem key_iff (x : Bool × Raw) (k : Step) :
    k ∈ keys x ↔ (children x).has k = true := by
  rw [← Object.isSome_read]
  rcases x with ⟨u,v⟩
  cases u <;> cases k with
  | index i => simp [keys, children] <;> split <;> simp
  | key name =>
    by_cases a : name = "on" <;> by_cases b : name = "next" <;>
      cases h : enabled v <;> simp_all [keys, children]

-- Any fixed finite set of scalar paths eventually remains constant.
-- Every complete state in this same run is different.
theorem blind (ds : List Nat) :
    (∃ bound, ∀ n ≥ bound, ∀ d ∈ ds,
      shown (chain n) d = true ∧
      read? (chain (n+1)) (path d ++ [.key "on"]) = some one) ∧
    Diverges (fun n => chain (n+1)) := by
  refine ⟨⟨ds.sum, ?_⟩, grows.1⟩
  intro n late d mem
  have bound : d ≤ ds.sum := by
    clear late
    induction ds with
    | nil => contradiction
    | cons k ks ih =>
      rw [List.sum_cons]
      rcases List.mem_cons.mp mem with rfl | h
      · omega
      · have := ih h
        omega
  simp [shown, rows, at_depth, Nat.le_trans bound late, show d < n+1 by omega]

theorem old_presence (n d : Nat) (old : shown (chain n) d = true) :
    shown (chain (n+1)) d = true := by
  simp [shown, rows] at old ⊢
  omega

-- The old last row already witnesses the new edge. It is unnecessary
-- to choose a fixed depth limit or follow the newly created child.
theorem exposed (n : Nat) :
    compareAt children (true, chain n) Prod.fst children (true, chain (n+1)) Prod.fst
      keys keys (path n) = false := by
  rw [compareAt, rows, rows, ite_eq_left (Nat.le_refl n), ite_eq_left (by omega),
    Nat.sub_self, show n+1-n = 1 by omega]
  rfl

theorem detected (n : Nat) (paths : List (List Step))
    (cover : ∀ p, follow children (true, chain n) p ≠ none → p ∈ paths) :
    paths.all (compareAt children (true, chain n) Prod.fst children (true, chain (n+1))
      Prod.fst keys keys) = false := by
  apply Bool.eq_false_iff.mpr
  intro h
  have yes := List.all_eq_true.mp h (path n) (cover _ (by simp [rows]))
  rw [exposed] at yes
  contradiction

theorem closed_passes (paths : List (List Step))
    (cover : ∀ p, follow children (true, closed) p ≠ none → p ∈ paths) :
    paths.all (compareAt children (true, closed) Prod.fst children (true, closed)
      Prod.fst keys keys) = true :=
  (scan_iff _ _ _ _ _ _ _ _ key_iff key_iff paths cover).mpr (fun _ => rfl)

#print axioms key_iff
#print axioms blind
#print axioms old_presence
#print axioms exposed
#print axioms detected
#print axioms closed_passes

#eval IO.println <| Id.run do
  let row := fun xs => "| " ++ String.intercalate " | " xs ++ " |"
  let head := ["wave", "A old rows remain", "A at last row", "A next appears", "B at root"]
  let mut lines := [row head, row (head.map fun _ => "---")]
  for n in [:5] do
    let left := (true, chain n)
    let right := (true, chain (n+1))
    let kept := (List.range (n+1)).all fun d => shown (chain (n+1)) d
    let same := compareAt children left Prod.fst children right Prod.fst keys keys (path n)
    let newRow := shown (chain (n+1)) (n+1)
    let stop := compareAt children (true, closed) Prod.fst children (true, closed)
      Prod.fst keys keys []
    lines := lines ++ [row [toString n, toString kept, toString same, toString newRow,
      toString stop]]
  return String.intercalate "\n" lines

end Checks.Scenes.RecursiveGate
