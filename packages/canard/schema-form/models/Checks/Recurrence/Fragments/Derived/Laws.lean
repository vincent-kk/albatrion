import Checks.Recurrence.Fragments.Derived.Basic
import Wave.Schema.Lifecycle.Laws
import Wave.Algebra.Object.Laws

namespace Wave.Recurrence.Derived

open Wave.Algebra Wave.Schema.Controls

variable {N : Type} (g : Schema N) (s : State N)

theorem read_inactive (fields : Fields N) (key : String) (off : g.active key = false) :
    g.read fields key = none := by
  rw [Schema.read, off]
  rfl

/-- Compare two stored objects under the same activity assignment.
    This comparison grants no permission to edit a frozen field. -/
theorem read_eq_of_active_eq (x y : Fields N)
    (same : ∀ k, g.active k = true → x.read k = y.read k) :
    g.read x = g.read y := by
  funext k
  cases h : g.active k with
  | false => rw [read_inactive _ _ _ h, read_inactive _ _ _ h]
  | true => exact congrArg (observedNumber g.rule (g.active k)) (same k h)

theorem readings_eq (expr : Formula N) (x y : Fields N) :
    expr.readings (g.read x) = expr.readings (g.read y) ↔
      ∀ key ∈ expr.sources, g.read x key =
        g.read y key := by
  unfold Formula.readings
  exact List.map_eq_map_iff

theorem read_watch (fields : Fields N) (k : String) :
    (watch g fields).read k = (g.formulas.read k).map fun expr =>
      expr.readings (g.read fields) := by
  cases h : g.formulas.has k <;> simp [Object.read, watch, h]

theorem same_subscription (x y : Fields N) (k : String)
    (same : ∀ expr, g.formulas.read k = some expr →
      ∀ key ∈ expr.sources, x.read key = y.read key) :
    (watch g x).read k = (watch g y).read k := by
  rw [read_watch, read_watch]
  cases h : g.formulas.read k with
  | none => rfl
  | some expr =>
    apply congrArg some
    exact (readings_eq g expr x y).mpr fun key hk =>
      congrArg (observedNumber g.rule (g.active key)) (same expr h key hk)

theorem watch_eq_iff (x y : Fields N) :
    watch g x = watch g y ↔ ∀ k expr, g.formulas.read k = some expr →
      ∀ key ∈ expr.sources, g.read x key =
        g.read y key := by
  constructor
  · intro eq k expr atKey
    have h := congrArg (fun o => o.read k) eq
    simp only [read_watch, atKey, Option.map_some, Option.some.injEq] at h
    exact (readings_eq g expr _ _).mp h
  · intro same
    apply Object.ext
    intro k
    rw [read_watch, read_watch]
    cases h : g.formulas.read k with
    | none => rfl
    | some expr => exact congrArg some ((readings_eq g expr _ _).mpr (same k expr h))

variable [DecidableEq N]

/-- A newly selected formula inspects the current field reading once.
    Its next observation is recorded whether or not it requests a write. -/
theorem on_entry (k : String) (expr : Formula N)
    (selected : g.formulas.read k = some expr) (active : g.active k = true)
    (fresh : s.last.read k = none) :
    let args := expr.readings (g.read s.fields)
    request g s k =
      (if (Wave.Schema.Field.read g.rule (s.fields.read k)).isNone
       then some ((expr.eval args).map Value.number) else none) ∧
    (step g s).last.read k = some args := by
  simp only [request, step, read_watch, selected, Option.bind_some, Option.map_some,
    active, Wave.Schema.Lifecycle.observe, fresh, answer]
  cases Wave.Schema.Field.read g.rule (s.fields.read k) <;> exact ⟨rfl, trivial⟩

/-- The formula has no default priority rule. It sees the result of entry.
    An issued request includes a request to clear the target. -/
theorem request_on_appearance_iff (k : String) (expr : Formula N)
    (selected : g.formulas.read k = some expr) (active : g.active k = true)
    (fresh : s.last.read k = none) (fallback proposed : Option (Value N))
    (entered : s.fields.read k = Wave.Schema.Lifecycle.start g.rule true fallback proposed) :
    request g s k ≠ none ↔
      Wave.Schema.Field.read g.rule proposed = none ∧
      Wave.Schema.Field.read g.rule fallback = none := by
  rw [(on_entry g s k expr selected active fresh).1, entered,
    ← Wave.Schema.Lifecycle.start_unreadable_iff]
  cases Wave.Schema.Field.read g.rule (Wave.Schema.Lifecycle.start g.rule true fallback proposed)
    <;> simp

theorem request_eq_of_active_eq (t : State N) (prior : s.last = t.last)
    (same : ∀ k, g.active k = true → s.fields.read k = t.fields.read k) :
    request g s = request g t := by
  funext k
  unfold request
  rw [read_eq_of_active_eq g _ _ same, prior]
  cases h : g.active k with
  | false => rfl
  | true => rw [same k h]

theorem read_step (k : String) :
    (step g s).fields.read k = (request g s k).getD (s.fields.read k) := by
  simp [step, writes]

theorem skip_unchanged (k : String) (same : (watch g s.fields).read k = s.last.read k) :
    request g s k = none := by
  rw [read_watch] at same
  unfold request
  rw [← same]
  cases g.formulas.read k <;> simp [answer]

/-- After the first observation, one changed reading suffices. The request
    uses the entire current tuple, even if the result will equal the old one. -/
theorem fire_changed (k : String) (expr : Formula N) (old : Fields N)
    (atKey : g.formulas.read k = some expr) (prior : s.last.read k = some (expr.readings (g.read old)))
    (changed : ∃ key ∈ expr.sources, g.read old key ≠
      g.read s.fields key) :
    request g s k = some ((expr.eval (expr.readings (g.read s.fields))).map Value.number) := by
  obtain ⟨key, mem, diff⟩ := changed
  have ne : expr.readings (g.read old) ≠ expr.readings (g.read s.fields) :=
    fun eq => diff ((readings_eq g expr old s.fields).mp eq key mem)
  simp [request, atKey, answer, prior, ne]

/-- A further request depends exactly on changes in subscribed readings
    across the previous step. Issuing a write alone is insufficient. -/
theorem request_after_step_iff (k : String) (expr : Formula N)
    (atKey : g.formulas.read k = some expr) :
    request g (step g s) k ≠ none ↔
      ∃ key ∈ expr.sources, g.read s.fields key ≠
        g.read (step g s).fields key := by
  have prior : (step g s).last.read k = some (expr.readings (g.read s.fields)) := by
    change (watch g s.fields).read k = _
    rw [read_watch, atKey]
    rfl
  constructor
  · intro issued
    apply Classical.byContradiction
    intro same
    have eq := (readings_eq g expr s.fields (step g s).fields).mpr fun key mem =>
      Decidable.byContradiction fun ne => same ⟨key, mem, ne⟩
    apply issued
    apply skip_unchanged
    rw [prior, read_watch, atKey, Option.map_some, eq]
  · intro changed
    rw [fire_changed g _ k expr s.fields atKey prior changed]
    exact Option.some_ne_none _

theorem fixed_iff : step g s = s ↔ watch g s.fields = s.last := by
  constructor
  · intro h
    exact congrArg State.last h
  · intro h
    have fields : (step g s).fields = s.fields := by
      apply Object.ext
      intro k
      rw [read_step, skip_unchanged g s k (by rw [h])]
      rfl
    change State.mk (step g s).fields (watch g s.fields) = s
    rw [fields, h]

/-- In a fixed state the subscriptions can be recovered from the object.
    This need not hold during propagation. -/
theorem fixed_ext (t : State N) (left : step g s = s) (right : step g t = t)
    (fields : s.fields = t.fields) : s = t := by
  have last : s.last = t.last := by
    rw [← (fixed_iff g s).mp left, ← (fixed_iff g t).mp right, fields]
  cases s
  cases t
  simp only [State.mk.injEq]
  exact ⟨fields, last⟩

/-- For an atomic edit of a settled object, compare the readings of the
    referenced fields before and after the edit. -/
theorem fixed_after_edit (fixed : step g s = s) (t : State N) (prior : t.last = s.last) :
    step g t = t ↔ ∀ k expr, g.formulas.read k = some expr →
      ∀ key ∈ expr.sources, g.read t.fields key =
        g.read s.fields key := by
  rw [fixed_iff, prior, ← (fixed_iff g s).mp fixed, watch_eq_iff]

/-- Even a formula target can be edited without triggering anything when
    no formula subscribes to that target. -/
theorem edit_unwatched (fixed : step g s = s) (key : String) (input : Input N)
    (free : ∀ k expr, g.formulas.read k = some expr → key ∉ expr.sources) :
    step g (setValue s key input) = setValue s key input := by
  apply (fixed_after_edit g s fixed (setValue s key input) rfl).mpr
  intro k expr h source mem
  exact congrArg (observedNumber g.rule (g.active source))
    (Object.read_write_of_ne _ _ _ (fun eq => free k expr h (eq ▸ mem)))

/-- Each formula target has positive rank, even for an empty reference list.
    A rank increases strictly from each subscribed source to its target.
    This is a proof hypothesis, never an evaluation order. -/
def Ranked (g : Schema N) (rank : String → Nat) : Prop :=
  ∀ k expr, g.formulas.read k = some expr →
    0 < rank k ∧ ∀ key ∈ expr.sources, rank key < rank k

variable {rank : String → Nat}

/-- At and after its rank, a field keeps its original through the next wave. -/
theorem stable_at (up : Ranked g rank) (n : Nat) (k : String) (bound : rank k ≤ n) :
    (run g s (n+1)).fields.read k = (run g s n).fields.read k := by
  induction n generalizing k with
  | zero =>
    cases h : g.formulas.read k with
    | none => simp [run, read_step, request, h]
    | some expr => exact False.elim (Nat.not_lt_zero _ (Nat.lt_of_lt_of_le (up k expr h).1 bound))
  | succ n ih =>
    rw [run, read_step]
    suffices same : (watch g (run g s (n+1)).fields).read k = (run g s (n+1)).last.read k by
      rw [skip_unchanged _ _ _ same]
      rfl
    change _ = (watch g (run g s n).fields).read k
    apply same_subscription
    intro expr h key mem
    exact ih key (Nat.le_of_lt_succ (Nat.lt_of_lt_of_le ((up k expr h).2 key mem) bound))

/-- A positive upper bound on all target ranks suffices for full settlement,
    including the last subscribed readings. -/
theorem settled_by_rank (up : Ranked g rank) (n : Nat)
    (bound : ∀ k expr, g.formulas.read k = some expr → rank k ≤ n + 1) :
    step g (run g s (n+1)) = run g s (n+1) := by
  apply (fixed_iff _ _).mpr
  apply Object.ext
  intro k
  change _ = (watch g (run g s n).fields).read k
  apply same_subscription
  intro expr h key mem
  exact stable_at g s up n key
    (Nat.le_of_lt_succ (Nat.lt_of_lt_of_le ((up k expr h).2 key mem) (bound k expr h)))

end Wave.Recurrence.Derived
