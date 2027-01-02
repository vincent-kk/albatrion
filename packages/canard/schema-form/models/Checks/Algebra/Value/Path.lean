import Wave.Algebra.Value.Path.Commutation
import Wave.Algebra.Array.Methods.Basic
import Wave.Algebra.Input.ObjectPath.Laws

open Wave.Algebra
open Wave.Algebra.Value.Path

#print axioms positions
#print axioms read?
#print axioms Value.Path.modify
#print axioms write
#print axioms positions_array
#print axioms read?_outside
#print axioms modify_outside
#print axioms modify_absent_index
#print axioms modify_inside
#print axioms length_modify_index
#print axioms modify_pushed
#print axioms modify_append
#print axioms read?_modify
#print axioms read?_modify_prefix
#print axioms read?_write
#print axioms modify_modify
#print axioms modify_of_no_position
#print axioms no_position_iff
#print axioms read?_absent
#print axioms read?_append
#print axioms read_join_append
#print axioms changed_at_prefix
#print axioms modify_present
#print axioms modify_outside_prefix
#print axioms write_write
#print axioms read?_modify_other_key
#print axioms read?_modify_other_index
#print axioms modify_keys_comm
#print axioms modify_indices_comm
#print axioms read?_keys
#print axioms modify_keys

namespace Checks.Algebra.Value.Path

private def empty : Option (Value Nat) := some (.object Object.empty)
private def rows (a : Wave.Algebra.Array (Value Nat)) : Option (Value Nat) :=
  some (.object (Object.empty.write "rows" (some (.array a))))
private def vacant (n : Nat) : Wave.Algebra.Array (Value Nat) :=
  Wave.Algebra.Array.ofObject n Object.empty
private def target (i : Nat) : List Step := [.key "rows", .index i, .key "x"]

-- Forming a missing array stops before the requested item, even at index zero.
theorem createWithoutInserting (i : Nat) (x : Option (Value Nat)) :
    read? empty (target i) = none ∧
    write empty (target i) x = rows (vacant 0) := by
  constructor
  · exact read?_outside none [.key "x"] i (Nat.zero_le i)
  · unfold write target
    rw [Value.Path.modify]
    simp only [empty, rows, Value.fields, Object.read_empty, modify_absent_index, vacant]

-- An authorized transition replaces the number even though no index can receive the write.
theorem numberToArray (n i : Nat) (x : Option (Value Nat)) :
    let root := some (Value.object (Object.empty.write "rows" (some (.number n))))
    write root (target i) x = rows (vacant 0) := by
  intro root
  unfold write target root
  rw [Value.Path.modify]
  simp only [Value.fields, Object.read_write]
  rw [modify_outside (some (.number n)) _ _ i (Nat.zero_le i), Object.write_write]
  rfl

example :
    write (some (.number 7)) [.index 0, .key "x"] (some (.number 1)) =
      some (.array (vacant 0)) := rfl

theorem keepExistingArray (a : Wave.Algebra.Array (Value Nat)) (i : Nat) (h : a.length ≤ i)
    (x : Option (Value Nat)) :
    write (rows a) (target i) x = rows a := by
  exact modify_outside_prefix (rows a) [.key "rows"] [.key "x"] (fun _ => x) a i rfl h

-- [] has no slot. [undefined] has a writable first slot.
theorem vacantSlot :
    let path := target 0
    let one := some (Value.number 1)
    let child := Value.object (Object.empty.write "x" one)
    read? (rows (vacant 0)) path = none ∧
    read? (rows (vacant 1)) path = some none ∧
    write (rows (vacant 1)) path one = rows ((vacant 1).write (0 : Fin 1) (some child)) := by
  refine ⟨rfl, rfl, ?_⟩
  simp only [write, target, rows, Value.Path.modify, Value.fields, Object.read_write,
    Object.write_write, positions_array]
  rfl

-- The same index becomes writable after push, including push of a vacancy.
theorem pushBeforeWrite :
    let a := vacant 0
    let one := some (Value.number 1)
    let child := Value.object (Object.empty.write "x" one)
    write (some (.array a)) [.index 0, .key "x"] one = some (.array a) ∧
    write (some (.array (a.push none))) [.index 0, .key "x"] one =
      some (.array (a.push (some child))) := by
  refine ⟨rfl, ?_⟩
  exact modify_pushed [.key "x"] (fun _ => some (.number 1)) none (vacant 0)

-- Deeper missing arrays are created inside the slot that already exists.
example :
    let path := [Step.index 0, .index 2, .key "x"]
    let result := write (some (.array (vacant 1))) path (some (.number 1))
    (positions result).items = [some (.array (vacant 0))] := rfl

-- The same update operation implements deep merge and direct replacement.
theorem mergeAtIdempotent {Number : Type} (p : Input Number)
    (root : Option (Value Number)) (path : List Step) :
    Value.Path.modify (Value.Path.modify root path p.merge) path p.merge =
      Value.Path.modify root path p.merge := by
  rw [modify_modify]
  exact congrArg (Value.Path.modify root path) (funext (Input.merge_idempotent p))

theorem mergeAtKeys {Number : Type} (p : Input Number) (root : Option (Value Number))
    (keys : List String) :
    Value.Path.modify root (keys.map Step.key) p.merge =
      (Input.nest keys p).merge root := by
  rw [modify_keys, Input.merge_nest]

-- A merge on an array element leaves its neighbors and the outer length intact.
example (p : Input Nat) (v : Value Nat) :
    let a := Wave.Algebra.Array.ofItems [none, some v]
    let result := Value.Path.modify (some (.array a)) [.index 0] p.merge
    (positions result).length = 2 ∧ (positions result).read (1 : Fin 2) = some v :=
  ⟨rfl, rfl⟩

-- Both positions exist. Each edit can create its own child object.
example (p q : Input Nat) :
    let root := some (Value.array (vacant 2))
    let i : List Step := [.index 0, .key "x"]
    let j : List Step := [.index 1, .key "x"]
    Value.Path.modify (Value.Path.modify root i p.merge) j q.merge =
      Value.Path.modify (Value.Path.modify root j q.merge) i p.merge :=
  modify_indices_comm _ [] [.key "x"] [.key "x"] p.merge q.merge
    (i := 0) (j := 1) (by decide)

-- Diverging by key versus index can change the container itself.
example :
    let before := rows (Wave.Algebra.Array.ofItems [some (.number 8)])
    let after := write before [.key "rows", .key "x"] (some (.number 7))
    read? before [.key "rows", .index 0] = some (some (.number 8)) ∧
    read? after [.key "rows", .index 0] = none :=
  ⟨rfl, rfl⟩

-- Replacing p swaps two children and preserves the third. Both changed
-- paths share p and the root. Neither intermediate pair is the final pair.
theorem replaceSubtree :
    let num (n : Nat) := some (Value.number n)
    let pair (x z : Nat) := some (Value.object
      (((Object.empty.write "x" (num x)).write "z" (num z)).write "keep" (num 9)))
    let p := [Step.key "p"]
    let before := write empty p (pair 1 2)
    let after := write before p (pair 2 1)
    let get (v : Option (Value Nat)) (k : String) := (read? v (p ++ [.key k])).join
    let xz (v : Option (Value Nat)) := (get v "x", get v "z")
    xz before = (num 1, num 2) ∧ xz after = (num 2, num 1) ∧
    get before "keep" = get after "keep" ∧
    (read? before p).join ≠ (read? after p).join ∧ before ≠ after ∧
    xz (write before (p ++ [.key "x"]) (num 2)) = (num 2, num 2) ∧
    xz (write before (p ++ [.key "z"]) (num 1)) = (num 1, num 1) := by
  intro num pair p before after get xz
  have x : get before "x" ≠ get after "x" := by
    change some (Value.number 1) ≠ some (Value.number 2)
    simp
  have parent := changed_at_prefix before p [.key "x"] after x
  have root := changed_at_prefix before [] p after parent
  exact ⟨rfl, rfl, rfl, parent, root, rfl, rfl⟩

-- A longer array can change the parent without changing the value at index 0.
example :
    let before := rows (vacant 0)
    let after := rows (vacant 1)
    (read? before [.key "rows", .index 0]).join =
      (read? after [.key "rows", .index 0]).join ∧
    (read? before [.key "rows"]).join ≠ (read? after [.key "rows"]).join := by
  refine ⟨rfl, fun eq => ?_⟩
  exact Nat.zero_ne_one (congrArg (fun v => (positions v).length) eq)

#print axioms replaceSubtree
#print axioms mergeAtIdempotent
#print axioms mergeAtKeys
#print axioms createWithoutInserting
#print axioms numberToArray
#print axioms keepExistingArray
#print axioms vacantSlot
#print axioms pushBeforeWrite

end Checks.Algebra.Value.Path
