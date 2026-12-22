import Wave.StepWave.Form.Program

namespace Wave.StepWave.Form.Traversal

open Wave.Algebra Wave.Algebra.Value.Path
open Wave.StepWave.Tree
open Wave.Schema.Graph (projected_child)

-- At a fork we only constrain pairs of indices. Keys retain their
-- declaration order, with no comparison of their spellings.
def fork : Step → Step → Prop
  | .index i, .index j => i < j
  | .key x, .key y => x ≠ y
  | _, _ => True

def before : Addr → Addr → Prop
  | _, [] => False
  | [], _ :: _ => True
  | x :: xs, y :: ys => fork x y ∨ (x = y ∧ before xs ys)

theorem common (p q r : Addr) : before (p ++ q) (p ++ r) ↔ before q r := by
  induction p with
  | nil => rfl
  | cons k _ ih => cases k <;> simp [before,fork,ih]

-- Pending subtrees are disjoint. Any descendant of the earlier one
-- precedes every descendant of the later one.
def apart (p q : Addr) := ∀ s t : Addr, before (p ++ s) (q ++ t)

theorem names (xs : List String) : xs.eraseDups.Pairwise (· ≠ ·) := by
  cases xs with
  | nil => simp
  | cons x xs =>
    rw [List.eraseDups_cons,List.pairwise_cons]
    refine ⟨?_,names _⟩
    intro y mem eq
    subst y
    simp at mem
termination_by xs.length
decreasing_by
  have h := List.length_filter_le (fun b => !(b == x)) xs
  simp only [List.length_cons]
  omega

variable {N D : Type} (g : Schema N D) (root : Raw N)

theorem children (p : Addr) : (g.next root p).Pairwise apart := by
  have order : (g.candidates root p).Pairwise fork := by
    rw [Schema.candidates,List.pairwise_append,List.pairwise_map,List.pairwise_map]
    refine ⟨names _,List.pairwise_lt_range,?_⟩
    intro u hu v hv
    obtain ⟨_,_,rfl⟩ := List.mem_map.mp hu
    obtain ⟨_,_,rfl⟩ := List.mem_map.mp hv
    trivial
  apply order.filterMap
  intro i j lt u hu v hv s t
  obtain ⟨rfl,_⟩ := (projected_child _ _ _ _ _ _).mp hu
  obtain ⟨rfl,_⟩ := (projected_child _ _ _ _ _ _).mp hv
  rw [List.append_assoc,List.append_assoc,common]
  exact Or.inl lt

theorem child (p q : Addr) (mem : q ∈ g.next root p) : ∃ k, q = p ++ [k] := by
  obtain ⟨k,h⟩ := (g.covers root p q).mp mem
  exact ⟨k,((projected_child _ _ _ _ _ _).mp h).1⟩

theorem ordered (fuel : Nat) (xs ps : List Addr)
    (pending : xs.Pairwise apart) (done : g.visit root fuel xs = some ps) :
    ps.Pairwise before ∧ ∀ q ∈ ps, ∃ p ∈ xs, ∃ s, q = p ++ s := by
  induction fuel generalizing xs ps with
  | zero =>
    cases xs with
    | nil => simp [Schema.visit] at done; simp [done]
    | cons => contradiction
  | succ fuel ih =>
    cases xs with
    | nil => simp [Schema.visit] at done; simp [done]
    | cons p xs =>
      obtain ⟨first,rest⟩ := List.pairwise_cons.mp pending
      rw [Schema.visit] at done
      obtain ⟨ys,h,rfl⟩ := Option.map_eq_some_iff.mp done
      have next : (g.next root p ++ xs).Pairwise apart := by
        refine List.pairwise_append.mpr ⟨children _ _ _,rest,?_⟩
        intro q mem u hu s t
        obtain ⟨k,rfl⟩ := child _ _ _ _ mem
        rw [List.append_assoc]
        exact first u hu _ _
      obtain ⟨sorted,desc⟩ := ih _ _ next h
      have each (q : Addr) (mem : q ∈ ys) :
          before p q ∧ ∃ a ∈ p :: xs, ∃ s, q = a ++ s := by
        obtain ⟨a,ha,s,rfl⟩ := desc q mem
        rcases List.mem_append.mp ha with ha | ha
        · obtain ⟨k,rfl⟩ := child _ _ _ _ ha
          rw [List.append_assoc]
          refine ⟨?_,p,by simp,_,rfl⟩
          simpa using (common p [] (k :: s)).mpr (by trivial)
        · exact ⟨by simpa using first a ha [] s,a,List.mem_cons_of_mem _ ha,s,rfl⟩
      refine ⟨List.pairwise_cons.mpr ⟨fun q mem => (each q mem).1,sorted⟩,?_⟩
      intro q mem
      rcases List.mem_cons.mp mem with rfl | tail
      · exact ⟨q,by simp,[],by simp⟩
      · exact (each q tail).2

theorem rows (p s t : Addr) (i j : Nat)
    (lt : before (p ++ .index i :: s) (p ++ .index j :: t)) : i ≤ j := by
  rcases (common _ _ _).mp lt with h | ⟨h,_⟩
  · exact Nat.le_of_lt h
  · exact Nat.le_of_eq (Step.index.inj h)

theorem unique (fuel : Nat) (ps : List Addr) (done : g.visit root fuel [[]] = some ps) :
    ps.Nodup := by
  apply (ordered g root _ _ _ (by simp) done).1.imp
  intro a b lt eq
  subst b
  have no := (common a [] []).mp (by simpa using lt)
  exact no

-- Source labels are only witnesses. Erasing them must recover the
-- existing write sequence, including batches with several destinations.
def labelled {α : Type} (ps : List Addr) (emit : Addr → List α) :=
  ps.flatMap fun p => (emit p).map fun w => (p,w)

theorem increasing {α : Type} (ps : List Addr) (emit : Addr → List α)
    (sorted : ps.Pairwise before) :
    (labelled ps emit).Pairwise (fun a b => a.1 = b.1 ∨ before a.1 b.1) := by
  apply List.pairwise_flatMap.mpr
  constructor
  · intro p _
    apply List.pairwise_map.mpr
    induction emit p with
    | nil => exact .nil
    | cons _ _ ih => exact .cons (fun _ _ => Or.inl rfl) ih
  · apply sorted.imp
    intro p q lt a ha b hb
    obtain ⟨_,_,rfl⟩ := List.mem_map.mp ha
    obtain ⟨_,_,rfl⟩ := List.mem_map.mp hb
    exact Or.inr lt

open Wave.StepWave.Integrated (Channel)
variable {I J : Type} {C : Channel N}

-- Routing can suppress a request, but cannot change its source or
-- insert a request at an earlier position.
theorem retain (m : Model N (Layout D) I J C) (x : Layout D)
    (r : Raw N) (xs : List (Addr × Entry N)) :
    ∃ ws : List (Addr × Change N), ws.map Prod.snd = routed m x r (xs.map Prod.snd) ∧
      (ws.map Prod.fst).Sublist (xs.map Prod.fst) := by
  induction xs generalizing r with
  | nil => exact ⟨[],rfl,.slnil⟩
  | cons a xs ih =>
    rw [List.map_cons,routed,List.map_cons]
    split
    · obtain ⟨ws,h,sub⟩ := ih r
      exact ⟨ws,h,sub.cons _⟩
    · rename_i p v _
      obtain ⟨ws,h,sub⟩ := ih (Value.Path.write r p v)
      exact ⟨(a.1,p,v)::ws,by simp [h],sub.cons_cons _⟩

variable [DecidableEq C.Input] [DecidableEq I] [DecidableEq J]
    (a : Program N D I J C) (t : Full N (Layout D) I J C)

theorem actual (ps : List Addr) (done : a.graph.visit root a.fuel [[]] = some ps)
    (current : t.1.1.shape = a.graph.table root a.fuel) (natural : a.order ps = ps) :
    ∃ ws : List (Addr × Change N),
    ws.map Prod.snd = injections (a.attached t.2) t.1.1 ∧
    (ws.map Prod.fst).Sublist
      ((labelled ps (fun p => issued (a.attached t.2) t.1.1 (a.key p))).map Prod.fst) ∧
    ws.Pairwise (fun l r => ∀ p i j s u, l.1 = p ++ .index i :: s →
      r.1 = p ++ .index j :: u → i ≤ j) := by
  let m := a.attached t.2
  let state := t.1.1
  let emit := fun p => issued m state (a.key p)
  obtain ⟨ws,eq,sub⟩ := retain m state.shape (applyAll state.root (formulas m state))
    (labelled ps emit)
  refine ⟨ws,?_,sub,?_⟩
  · have keys : (evaluator m state.shape).keys = ps.map a.key := by
      change (a.order (Schema.pathsOf t.1.1.shape)).map _ = _
      rw [current,Schema.listed _ _ _ _ done,natural]
    rw [eq,injections]
    dsimp only
    rw [keys]
    simp only [labelled,List.map_flatMap,List.map_map,Function.comp_def,List.flatMap_map,
      show ∀ l : List (Entry N), l.map (fun x => x) = l from fun l => List.map_id l]
    rfl
  · have sorted : ((labelled ps emit).map Prod.fst).Pairwise
        (fun p q => p = q ∨ before p q) :=
      List.pairwise_map.mpr (increasing _ emit (ordered _ _ _ _ _ (by simp) done).1)
    apply (List.pairwise_map.mp (sorted.sublist sub)).imp
    intro l r h p i j s u hl hr
    change l.1 = r.1 ∨ before l.1 r.1 at h
    rw [hl,hr] at h
    rcases h with eq | lt
    · exact Nat.le_of_eq (Step.index.inj (List.cons.inj (List.append_cancel_left eq)).1)
    · exact rows _ _ _ _ _ lt

#print axioms retain

#print axioms common
#print axioms names
#print axioms children
#print axioms child
#print axioms ordered
#print axioms rows
#print axioms unique
#print axioms increasing
#print axioms actual
end Wave.StepWave.Form.Traversal
