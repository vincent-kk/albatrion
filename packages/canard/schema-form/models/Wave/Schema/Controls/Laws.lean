import Wave.Schema.Controls.Basic
import Wave.Schema.Lifecycle.Laws

namespace Wave.Schema.Controls

open Wave.Algebra

variable {N : Type} (b : Binding N) (fields : Fields N)

section
variable (rule : Interpretation N) (key : String) (active : Fields N → Bool)
  (fallback : Option (Value N)) (proposed : Fields N)

theorem reconcile_same : reconcile rule key active fallback fields fields = fields := by
  unfold reconcile
  cases active fields <;> simp [Lifecycle.update]

theorem reconcile_other {other : String} (ne : other ≠ key) :
    (reconcile rule key active fallback fields proposed).read other = proposed.read other :=
  Object.read_write_of_ne _ _ _ ne

theorem reconcile_entry (off : active fields = false) (on : active proposed = true) :
    (reconcile rule key active fallback fields proposed).read key =
      Lifecycle.start rule true fallback (proposed.read key) := by
  simp [reconcile, off, on, Lifecycle.update_appearing]

/-- A previously active field keeps the joint proposal even when the gate closes. -/
theorem reconcile_from_active (on : active fields = true) :
    reconcile rule key active fallback fields proposed = proposed := by
  simp [reconcile, on, Lifecycle.update]

end

/-- A gate change alone preserves the stored original, including a
    missing or unreadable value. There is no default in this fragment. -/
theorem mergeControlled_omitted (rule : Interpretation N) (key : String)
    (active : Fields N → Bool) (patch : Object String (Input N))
    (omitted : patch.read key = none) :
    (mergeControlled rule key active fields patch).read key = fields.read key := by
  simp only [mergeControlled, reconcile, Object.read_write, Input.read_merge_omitted _ _ _ omitted]
  cases active fields <;>
    cases active (Value.fields ((Input.object patch).merge (some (.object fields)))) <;>
    simp [Lifecycle.update, Lifecycle.start_no_default, Value.fields]

/-- The two references need not be distinct, but neither reads the target. -/
theorem watch_write_target (x : Option (Value N))
    (gate : b.active.source ≠ b.target) (source : b.derived.source ≠ b.target) :
    watch b (fields.write b.target x) = watch b fields := by
  simp [watch, enabled, number, Object.read_write_at, gate, source]
  rfl

/-- Changing only a gate reading while it stays true leaves the subscription alone. -/
theorem watch_active (other : Fields N)
    (left : enabled b fields = true) (right : enabled b other = true)
    (same : number b fields b.derived.source = number b other b.derived.source) :
    watch b fields = watch b other := by
  simp [watch, left, right, same]

end Wave.Schema.Controls
