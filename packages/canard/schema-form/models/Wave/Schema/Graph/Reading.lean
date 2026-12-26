import Wave.Schema.Branch.Laws
import Wave.Schema.Lifecycle.Laws

namespace Wave.Schema.Graph.Reading

open Wave.Algebra Wave.Algebra.Value.Path Wave.Schema

variable {N : Type} (rule : List Step → Interpretation N) (shown : List Step → Bool)

-- The structure is fixed while looking up a source. This is the input
-- to the last field, not a public reading of that field.
def inputAt (base : List Step) (raw : Option (Value N)) : List Step → Option (Value N)
  | [] => raw
  | k :: rest =>
    let view := Lifecycle.observe (rule base) (shown base) raw
    inputAt (base ++ [k]) (read? view [k]).join rest

-- A finite composition to compare with direct lookup. At the frontier
-- this exposes the local interpretation only. Do not treat a truncated
-- container as the complete view of a deeper subtree.
def compose (base : List Step) (raw : Option (Value N)) : Nat → Option (Value N)
  | 0 => Lifecycle.observe (rule base) (shown base) raw
  | depth + 1 =>
    if shown base then
      Branch.read (rule base) (fun k v => compose (base ++ [k]) (some v) depth) raw
    else none

variable (base : List Step) (raw : Option (Value N)) (p q : List Step) (depth : Nat)

theorem split_path :
    inputAt rule shown base raw (p ++ q) =
      inputAt rule shown (base ++ p) (inputAt rule shown base raw p) q := by
  induction p generalizing base raw with
  | nil => simp [inputAt]
  | cons k ks ih => simp only [List.cons_append, inputAt, ih, List.append_assoc, List.nil_append]

theorem absent :
    inputAt rule shown base none p = none := by
  induction p generalizing base with
  | nil => rfl
  | cons k ks ih =>
    have empty : Lifecycle.observe (rule base) (shown base) none = none := by
      cases shown base <;> rfl
    rw [inputAt, empty]
    cases k <;> exact ih _

theorem hidden (off : shown base = false) (k : Step) :
    inputAt rule shown base raw (k :: p) = none := by
  rw [inputAt, off, Lifecycle.frozen_hidden]
  cases k <;> exact absent rule shown _ _

@[simp] theorem compose_none :
    compose rule shown base none depth = none := by
  cases depth <;> cases h : shown base <;> simp [compose, h] <;> rfl

theorem one_step (k : Step) :
    (read? (compose rule shown base raw (depth + 1)) [k]).join =
      compose rule shown (base ++ [k]) (inputAt rule shown base raw [k]) depth := by
  cases h : shown base with
  | false =>
    rw [compose, h, hidden rule shown base raw [] h k, compose_none]
    cases k <;> rfl
  | true =>
    simp only [compose, h, ite_true, Branch.read_step, inputAt, Lifecycle.observe]
    cases read? (Field.read (rule base) raw) [k] with
    | none => simp
    | some x => cases x <;> simp

theorem lookup :
    (read? (compose rule shown base raw (depth + p.length)) p).join =
      compose rule shown (base ++ p) (inputAt rule shown base raw p) depth := by
  induction p generalizing base raw with
  | nil => simp [read?, inputAt]
  | cons k ks ih =>
    rw [show k :: ks = [k] ++ ks from rfl, read_join_append,
      List.length_append, List.length_singleton, ← Nat.add_assoc, Nat.add_right_comm depth 1, one_step, ih,
      split_path rule shown base raw [k] ks, List.append_assoc]

theorem local_read :
    (read? (compose rule shown base raw p.length) p).join =
      Lifecycle.observe (rule (base ++ p)) (shown (base ++ p))
        (inputAt rule shown base raw p) := by
  simpa [compose] using lookup rule shown base raw p 0

-- Reading a scalar tag does not depend on how much deeper other
-- fields have been composed.
theorem tag (name : String) :
    (read? (compose rule shown base raw (depth + p.length)) p).join = some (.string name) ↔
      Lifecycle.observe (rule (base ++ p)) (shown (base ++ p))
        (inputAt rule shown base raw p) = some (.string name) := by
  rw [lookup]
  cases depth with
  | zero => rfl
  | succ n =>
    simp only [compose, Lifecycle.observe, Branch.read]
    cases shown (base ++ p) <;> simp
    cases Field.read (rule (base ++ p)) (inputAt rule shown base raw p) with
    | none => simp
    | some v => cases v <;> simp

#print axioms compose_none
#print axioms tag
#print axioms split_path
#print axioms absent
#print axioms hidden
#print axioms one_step
#print axioms lookup
#print axioms local_read

end Wave.Schema.Graph.Reading
