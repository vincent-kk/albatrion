import Wave.Algebra.Value.Observation
import Wave.Algebra.Value.Fill.Laws

namespace Wave.Algebra.Value.Protection

open Wave.Algebra Wave.Algebra.Value.Path Wave.Algebra.Value.Observation

abbrev Mask := List Step → Bool

variable {N : Type}

-- Read a candidate array at exactly the supplied length. Missing
-- positions and empty slots both contribute no candidate value.
def slots (n : Nat) (y : Raw N) : Object (Fin n) (Value N) :=
  Object.ofRead (fun i => (read? y [.index i.val]).join)
    ⟨List.finRange n, fun i h => (h (List.mem_finRange i)).elim⟩

-- A mark protects the scalar, the object constructor, or the array
-- constructor and length. Only marked descendants retain their data.
def combine : Value N → Mask → Raw N → Raw N
  | .object ⟨d, child⟩, mark, y =>
    if mark [] then
      let o := Value.fields y
      some (.object (o.overlay ⟨d, fun k h =>
        combine (child k h) (fun p => mark (.key k :: p)) (o.read k)⟩))
    else y
  | .array ⟨n, d, child⟩, mark, y =>
    if mark [] then
      let o := slots n y
      some (.array (Wave.Algebra.Array.ofObject n (o.overlay ⟨d, fun i h =>
        combine (child i h) (fun p => mark (.index i.val :: p)) (o.read i)⟩)))
    else y
  | v, mark, y => if mark [] then some v else y

def mix (mark : Mask) (x y : Raw N) := match x with
  | none => y
  | some v => combine v mark y

def fill (x y : Raw N) := mix (fun _ => true) x y

def support (x : Raw N) : Mask := fun p => ((read? x p).join).isSome

def child (x : Raw N) (k : Step) := (read? x [k]).join

variable (m : Mask) (x y : Raw N)

@[simp] theorem absent : mix m none y = y := by rfl

theorem unmarked (off : m [] = false) : mix m x y = y := by
  cases x with
  | none => rfl
  | some v => cases v <;> simp [mix, combine, off]

theorem object (o : Object String (Value N)) (k : String) (on : m [] = true) :
    child (mix m (some (.object o)) y) (.key k) =
      mix (fun p => m (.key k :: p)) (o.read k) ((Value.fields y).read k) := by
  obtain ⟨d, f⟩ := o
  simp only [child, mix, combine, on, ite_true,
    read?, Value.fields, Object.read_overlay]
  by_cases h : d.has k <;> simp [Object.read, h]

theorem array (a : Wave.Algebra.Array (Value N)) (i : Nat) (inRange : i < a.length)
    (on : m [] = true) :
    child (mix m (some (.array a)) y) (.index i) =
      mix (fun p => m (.index i :: p)) (a.read ⟨i,inRange⟩) (child y (.index i)) := by
  obtain ⟨n, d, f⟩ := a
  change i < n at inRange
  rw [mix, combine, ite_eq_left on]
  change (if h : i < n then some (((slots n y).overlay
      ⟨d, fun j hj => combine (f j hj) (fun p => m (.index j.val :: p)) ((slots n y).read j)⟩).read ⟨i,h⟩)
      else none).join = _
  rw [dite_eq_left inRange, Option.join_some, Object.read_overlay]
  simp only [slots, Object.read_ofRead, Wave.Algebra.Array.read, Wave.Algebra.Array.fields]
  by_cases h : d.has ⟨i,inRange⟩ <;> simp [Object.read, h, mix, child]

theorem length (a : Wave.Algebra.Array (Value N)) (on : m [] = true) :
    (positions (mix m (some (.array a)) y)).length = a.length := by
  cases a
  simp [mix, combine, on, Wave.Algebra.Array.ofObject]

theorem top (on : m [] = true) :
    probe (mix m x y) [] = (probe x [] <|> probe y []) := by
  cases x with
  | none => rfl
  | some v => cases v <;> simp [probe, read?, label, mix, combine, on, Wave.Algebra.Array.ofObject]

def admits : Raw N → Step → Bool
  | none, _ => true
  | some (.object _), .key _ => true
  | some (.array a), .index i => decide (i < a.length)
  | _, _ => false

theorem down (k : Step) (on : m [] = true) :
    child (mix m x y) k = if admits x k then
      mix (fun p => m (k :: p)) (child x k) (child y k) else none := by
  cases x with
  | none => cases k <;> rfl
  | some v =>
    cases v with
    | object o =>
      cases k with
      | key n => exact object m y o n on
      | index i => rw [mix, combine, ite_eq_left on]; rfl
    | array a =>
      cases k with
      | key n => rw [mix, combine, ite_eq_left on]; rfl
      | index i =>
        by_cases h : i < a.length
        · rw [array m y a i h on, ite_eq_left (by simp [admits, h])]
          have e : child (some (.array a)) (.index i) = a.read ⟨i,h⟩ := by
            simp [child, read?, positions, h]
          rw [e]
        · rw [ite_eq_right (by simp [admits, h])]
          unfold child
          rw [read?_outside _ [] i (by rw [length m y a on]; omega)]
          rfl
    | _ => cases k <;> rw [mix, combine, ite_eq_left on] <;> first | rfl | simp

#print axioms absent
#print axioms unmarked
#print axioms object
#print axioms array
#print axioms length
#print axioms top
#print axioms down

end Wave.Algebra.Value.Protection
