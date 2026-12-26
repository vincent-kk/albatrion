import Wave.Algebra.Array.Methods.Basic
import Wave.Algebra.Array.Laws

namespace Wave.Algebra.Array

variable {X : Type u} (a : Array X) (xs : List (Option X))

@[simp] theorem length_items : a.items.length = a.length := List.length_ofFn

theorem getElem?_items (i : Nat) :
    a.items[i]? = if h : i < a.length then some (a.read ⟨i, h⟩) else none :=
  List.getElem?_ofFn

@[simp] theorem read_ofItems (i : Fin xs.length) :
    (ofItems xs).read i = xs[i.val] := by
  simp only [ofItems, read, fields_ofObject]
  apply Object.read_ofRead

@[simp] theorem items_ofItems : (ofItems xs).items = xs := by
  have h : (ofItems xs).read = fun i : Fin xs.length => xs[i.val] :=
    funext (read_ofItems xs)
  exact (congrArg List.ofFn h).trans List.ofFn_getElem

@[simp] theorem ofItems_items : ofItems a.items = a := by
  refine ext (length_items a) ?_
  intro i
  exact (read_ofItems a.items i).trans (List.getElem_ofFn i.isLt)

variable (i j : Nat) (x : Option X)

theorem length_insert (h : i ≤ a.length) : (a.insert i x).length = a.length + 1 := by
  change (a.items.insertIdx i x).length = _
  simp [List.length_insertIdx, h]

theorem insert_outside (h : a.length < i) : a.insert i x = a := by
  unfold insert
  rw [List.insertIdx_of_length_lt (by simpa using h), ofItems_items]

theorem getElem?_insert (h : i ≤ a.length) :
    (a.insert i x).items[j]? =
      if j < i then a.items[j]? else if j = i then some x else a.items[j - 1]? := by
  rw [insert, items_ofItems, List.getElem?_insertIdx, length_items]
  by_cases hji : j = i
  · subst j
    simp [h]
  · simp [hji]

theorem length_remove (h : i < a.length) : (a.remove i).length = a.length - 1 := by
  change (a.items.eraseIdx i).length = _
  simp [List.length_eraseIdx, h]

theorem remove_outside (h : a.length ≤ i) : a.remove i = a := by
  unfold remove
  rw [List.eraseIdx_of_length_le (by simpa using h), ofItems_items]

theorem getElem?_remove :
    (a.remove i).items[j]? = if j < i then a.items[j]? else a.items[j + 1]? := by
  rw [remove, items_ofItems, List.getElem?_eraseIdx]

@[simp] theorem remove_insert : (a.insert i x).remove i = a := by
  rw [remove, insert, items_ofItems, List.eraseIdx_insertIdx_self, ofItems_items]

@[simp] theorem length_push : (a.push x).length = a.length + 1 :=
  length_insert a _ x (Nat.le_refl _)

@[simp] theorem items_push : (a.push x).items = a.items ++ [x] := by
  rw [push, insert, items_ofItems, ← length_items a, List.insertIdx_length_self]

theorem items_write (i : Fin a.length) : (a.write i x).items = a.items.set i.val x := by
  apply List.ext_getElem (by simp)
  intro j hj hset
  rw [List.getElem_set]
  simp only [items, List.getElem_ofFn]
  split
  · rename_i h
    subst j
    exact read_write _ _ _
  · rename_i h
    exact read_write_of_ne a i x (fun eq => h (congrArg Fin.val eq.symm))

theorem read_push_last (h : a.length < (a.push x).length) :
    (a.push x).read ⟨a.length, h⟩ = x := by
  have e := getElem?_items (a.push x) a.length
  rw [dite_eq_left h, items_push, List.getElem?_append_right (by simp)] at e
  simpa using e.symm

theorem write_push_last (y : Option X) (h : a.length < (a.push x).length) :
    (a.push x).write ⟨a.length, h⟩ y = a.push y := by
  have eq : ((a.push x).write ⟨a.length, h⟩ y).items = (a.push y).items := by
    rw [items_write, items_push, items_push, List.set_append_right _ _ (by simp)]
    simp
  simpa only [ofItems_items] using congrArg ofItems eq

@[simp] theorem length_pop : a.pop.1.length = a.length - 1 := by
  change (a.items.eraseIdx (a.length - 1)).length = _
  rw [List.length_eraseIdx, length_items]
  split <;> omega

theorem pop_last : a.pop.2 = a.items[a.length - 1]? := by
  rw [pop, ← length_items a]
  exact List.getLast?_eq_getElem?

@[simp] theorem pop_push : (a.push x).pop = (a, some x) := by
  rw [pop, length_push, Nat.add_sub_cancel, items_push, List.getLast?_concat]
  rw [push, remove_insert]

theorem push_pop (h : a.pop.2 = some x) : a.pop.1.push x = a := by
  obtain ⟨xs, eq⟩ := List.getLast?_eq_some_iff.mp (show a.items.getLast? = some x from h)
  have e : a = (ofItems xs).push x := by
    calc
      a = ofItems a.items := (ofItems_items a).symm
      _ = ofItems ((ofItems xs).push x).items := by rw [items_push, items_ofItems, eq]
      _ = _ := ofItems_items _
  rw [e, pop_push]

@[simp] theorem length_clear : a.clear.length = 0 := rfl

@[simp] theorem clear_idempotent : a.clear.clear = a.clear := rfl

theorem clear_eq_self (h : a.length = 0) : a.clear = a := by
  apply ext h.symm
  exact fun i => Fin.elim0 i

theorem pop_empty (h : a.length = 0) : a.pop = (a, none) := by
  rw [← clear_eq_self a h]
  rfl

end Wave.Algebra.Array
