import Checks.Recurrence.Tree.Protection.Return
import Wave.Algebra.Array.Methods.Laws

namespace Wave.StepWave.Tree.Protection

open Wave.Algebra Wave.Algebra.Value.Path
open Wave.StepWave.Integrated (Channel active)
variable {N X I J : Type} {C : Channel N}
    (rows : Wave.Algebra.Array (Value N)) (i j : Nat) (v : Raw N)

theorem row (p : Addr) : (read? (some (.array rows)) (.index j :: p)).join =
    (read? rows.items[j]?.join p).join := by
  rw [show Step.index j :: p = [.index j] ++ p from rfl, read_join_append]
  rw [Wave.Algebra.Array.getElem?_items]
  by_cases h : j < rows.length <;> simp [read?,positions,h]

theorem survivor (p : Addr) :
    (i < j → (read? (some (.array (rows.remove i))) (.index (j-1) :: p)).join =
      (read? (some (.array rows)) (.index j :: p)).join) ∧
    (i ≤ rows.length → i ≤ j →
      (read? (some (.array (rows.insert i v))) (.index (j+1) :: p)).join =
      (read? (some (.array rows)) (.index j :: p)).join) := by
  constructor
  · intro h
    rw [row, row, Wave.Algebra.Array.getElem?_remove, ite_eq_right (by omega), Nat.sub_add_cancel (by omega)]
  · intro h le
    rw [row, row, Wave.Algebra.Array.getElem?_insert _ _ _ _ h,
      ite_eq_right (by omega), ite_eq_right (by omega), Nat.add_sub_cancel]

variable (m old : Model N X I J C) (s : State N X I J C)
    (y : X) (prior : String → Option String) (k : String)

theorem inserted (h : i ≤ rows.length) (loc : m.addr y k = [.index i])
    (new : prior k = none) :
    let root := some (Value.array (rows.insert i v))
    let u := capture m (transfer m y root old s prior)
    let b := active (m.frame y) y k && (v.map fun w =>
      (Wave.Schema.Field.read ((m.frame y).rule y k) (some w)).isSome && m.protect y k w).getD false
    u.1.held k = b ∧ u.1.lastF k = none ∧ u.1.lastH k = none ∧
      ∀ a p, u.2 k a p = (b && inside v (read? (m.view y root) [.index i]).join a p) := by
  intro root u b
  have hit : (read? root (m.addr y k)).join = v := by
    rw [loc, row, Wave.Algebra.Array.getElem?_insert _ _ _ _ h]
    simp [read?]
  have held : u.1.held k = b := by
    simp only [u,capture,transfer,mark,hit,new]
    rfl
  refine ⟨held, by simp [u,capture,transfer,new], by simp [u,capture,transfer,new], ?_⟩
  intro a p
  change (u.1.held k && inside (read? root (m.addr y k)).join
    (read? (m.view y root) (m.addr y k)).join a p) = _
  rw [held, hit, loc]

variable [DecidableEq C.Input] [DecidableEq I] [DecidableEq J]

-- The same argument works for every matched descendant of a moved row.
theorem continuing (root : Raw N) (fromKey : String) (moved : prior k = some fromKey)
    (was : active (old.frame s.shape) s.shape fromKey = true) (n : Nat)
    (on : ∀ i ≤ n, let t := trace m (capture m (transfer m y root old s prior)) i
      active (m.frame t.1.shape) t.1.shape k = true) :
    let u := capture m (transfer m y root old s prior)
    let t := trace m u n
    u.1.lastF k = s.lastF fromKey ∧ u.1.lastH k = s.lastH fromKey ∧
      t.1.held k = false ∧ t.2 k = fun _ _ => false := by
  intro u t
  obtain ⟨off,f,h⟩ := carried m y root old s prior k fromKey moved was
  obtain ⟨hold,d⟩ := continuous m u k n on
  refine ⟨f,h,hold.trans off,d.trans ?_⟩
  funext a p
  simp [u,capture,off]

#print axioms row
#print axioms survivor
#print axioms inserted
#print axioms continuing

end Wave.StepWave.Tree.Protection
