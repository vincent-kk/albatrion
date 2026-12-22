import Lean.Data.Json
import Checks.Recurrence.Fragments.First.Laws
import Wave.Schema.Controls.Laws
import Checks.Schema.Field

namespace Checks.Scenes.Reentry

open Wave.Algebra Wave.Schema.Controls Wave.Recurrence
open Wave.Recurrence.Inject.Ordered (State)

private def rule := Checks.Schema.Field.numeric
private def factor : Nat := 100
private def fallback : Nat := 3
private def chain := [("copy", "source"), ("lag", "copy"), ("rate", "lag")]
private def left := "copy"
private def right := "lag"
private def price : Unary Nat (Option Nat) := ⟨"rate", fun x => x.map (· * factor)⟩

private def schema : Lean.Json :=
  let number := ("type", Lean.Json.str "number")
  let link := fun (k, src) => (k, Lean.Json.mkObj [number,
    ("controls", Lean.Json.mkObj [("derived", .str ("../" ++ src))])])
  let cost := Lean.Json.mkObj [number, ("default", .num fallback),
    ("controls", Lean.Json.mkObj [
      ("active", .str ("../" ++ left ++ " === ../" ++ right)),
      ("derived", .str ("../" ++ price.source ++ " * " ++ toString factor))])]
  Lean.Json.mkObj [("type", .str "object"), ("properties", Lean.Json.mkObj
    ([("source", Lean.Json.mkObj [number])] ++ chain.map link ++ [("cost", cost)]))]

#guard (Lean.Json.parse (include_str "Reentry.json")).toOption == some schema

private def graph (on : Bool) : Inject.Ordered.Schema Nat where
  derived := {
    rule
    formulas := (chain.foldl (fun o (k, src) => o.write k
      (some (Unary.asFormula (N := Nat) ⟨src, id⟩))) (Object.empty : Object String (Formula Nat))).write
        "cost" (if on then some price.asFormula else none)
    active := fun k => if k = "cost" then on else true }
  handlers := []

private def enabled (o : Fields Nat) :=
  decide (numericReading rule (o.read left) = numericReading rule (o.read right))

private def current (s : State Nat) := graph (enabled s.core.fields)
private def read (s : State Nat) := (current s).derived.read s.core.fields
private def request (s : State Nat) := Derived.request (current s).derived s.core
private def num (n : Nat) := some (Value.number n)

private def load : State Nat :=
  Inject.Ordered.initial (["source", "copy", "lag", "rate"].foldl
    (fun o k => o.write k (some (.number 1))) (Object.empty.write "cost" (some (.number 7))))

private def initial := Inject.Ordered.step (current load) load

-- All five targets already have readable values. Initialization only records readings.
theorem initialized :
    initial.core.fields = load.core.fields ∧ initial ≠ load ∧
    Inject.Ordered.step (current initial) initial = initial := by
  have quiet : Derived.writes (graph true).derived load.core = Object.empty := by
    apply Object.ext
    intro k
    rw [Derived.writes, Object.read_ofRead, Object.read_empty]
    by_cases a : k = "cost"
    · subst k; rfl
    by_cases b : k = "copy"
    · subst k; rfl
    by_cases c : k = "lag"
    · subst k; rfl
    by_cases e : k = "rate"
    · subst k; rfl
    simp [Derived.request, graph, chain, Object.read_write_at, a, b, c, e]
  have fields : initial.core.fields = load.core.fields := by
    change load.core.fields.overlay (Derived.writes (graph true).derived load.core) = _
    rw [quiet, Object.overlay_empty]
  refine ⟨fields, ?_, (Inject.Ordered.fixed_iff _ _).mpr ⟨(Derived.fixed_iff _ _).mpr ?_, rfl⟩⟩
  · intro eq
    have h := congrArg (fun s : State Nat => s.core.last.read "cost") eq
    change some [some 1] = (none : Option (List (Option Nat))) at h
    cases h
  · rw [current, fields]
    rfl

-- One parent merge either omits cost or explicitly clears it.
private def edit (clear : Bool) : State Nat :=
  let patch := Object.empty.write "source" (some (Input.number 2))
  let input := if clear then patch.write "cost" (some .undefined) else patch
  {initial with core := Derived.mergeObject initial.core input}

-- No incoming protection survives initialization. Only the gate can bring cost back.
private def advance (d : Option Nat) (s : State Nat) : State Nat :=
  let t := Inject.Ordered.step (current s) s
  let fields := reconcile rule "cost" enabled (d.map Value.number) s.core.fields t.core.fields
  {t with core := {t.core with fields}}

private def hidden (d : Option Nat) (clear : Bool) := advance d (edit clear)
private def back (d : Option Nat) (clear : Bool) := advance d (hidden d clear)

section
variable (d : Option Nat) (clear : Bool)

theorem disappears :
    let s := edit clear
    let t := hidden d clear
    enabled s.core.fields = true ∧ request s "copy" = some (num 2) ∧
    request s "cost" = none ∧ enabled t.core.fields = false ∧
    read t "cost" = none ∧ t.core.fields.read "cost" = (if clear then none else num 7) ∧
    t.core.last.read "cost" = some [some 1] := by
  cases clear <;> exact ⟨rfl, rfl, rfl, rfl, rfl, rfl, rfl⟩

theorem reappears :
    let s := hidden d clear
    let t := back d clear
    request s "lag" = some (num 2) ∧ request s "cost" = none ∧
    enabled t.core.fields = true ∧ t.core.last.read "cost" = none ∧
    t.core.fields.read "cost" = (if clear then d.map Value.number else num 7) := by
  cases clear <;> cases d <;> exact ⟨rfl, rfl, rfl, rfl, rfl⟩

end

#print axioms initialized
#print axioms disappears
#print axioms reappears

-- Only cost is entering. The gate depends on copy and lag, never on cost.
private def keep (d : Option Nat) (clear : Bool) :=
  let t := back d clear
  First.select (current t).derived (· == "cost") t.core.fields

private def next (p : Fields Nat) (s : State Nat) := First.step (current s) p s

section
variable (d : Option Nat) (clear : Bool)

private def updated := next (keep d clear) (back d clear)
private def finalState := next (keep d clear) (updated d clear)

theorem firstRequests :
    let s := back d clear
    (keep d clear).read "cost" = (if clear then d.map Value.number else num 7) ∧
    request s "rate" = some (num 2) ∧
    request s "cost" = (if clear && d.isNone then some (num 100) else none) := by
  cases clear <;> cases d <;> exact ⟨rfl, rfl, rfl⟩

private theorem updated_eq :
    updated d clear =
      First.view (Object.empty.write "cost" (if clear then d.map Value.number else num 7))
        (Inject.Ordered.step (graph true) (back d clear)) := by
  have held : keep d clear =
      Object.empty.write "cost" (if clear then d.map Value.number else num 7) := by
    apply Object.ext
    intro k
    by_cases h : k = "cost"
    · subst k
      rw [Object.read_write]
      exact (firstRequests d clear).1
    simp [keep, First.read_select, Object.read_write_at, h]
  have same : First.view (keep d clear) (back d clear) = back d clear :=
    First.view_select_self _ _ _
  rw [updated, next, First.step, same, current, (reappears d clear).2.2.1, held]

theorem changedRate :
    let s := updated d clear
    enabled s.core.fields = true ∧ read s "rate" = some 2 ∧
    s.core.last.read "cost" = some [some 1] ∧
    read s "cost" = (if clear then some (d.getD 100) else some 7) ∧
    request s "cost" = some (num 200) := by
  rw [updated_eq]
  cases clear <;> cases d <;> exact ⟨rfl, rfl, rfl, rfl, rfl⟩

private theorem visible :
    First.view (keep d clear) (updated d clear) = updated d clear :=
  First.view_idempotent _ _

private theorem noOther (k : String) (h : k ≠ "cost") :
    request (updated d clear) k = none := by
  unfold request
  rw [current, (changedRate d clear).1, updated_eq]
  by_cases a : k = "copy"
  · subst k; cases clear <;> rfl
  by_cases b : k = "lag"
  · subst k; cases clear <;> rfl
  by_cases c : k = "rate"
  · subst k; cases clear <;> rfl
  simp [Derived.request, graph, chain, Object.read_write_at, a, b, c, h]

private theorem finalRead (k : String) :
    (finalState d clear).core.fields.read k =
      ((keep d clear).read k <|>
        (request (updated d clear) k).getD ((updated d clear).core.fields.read k)) := by
  rw [finalState, next, First.step, visible, First.read_view]
  change (_ <|> (Derived.step (current (updated d clear)).derived
    (updated d clear).core).fields.read k) = _
  rw [Derived.read_step]
  rfl

private theorem unchanged (k : String) (h : k ≠ "cost") :
    (finalState d clear).core.fields.read k = (updated d clear).core.fields.read k := by
  rw [finalRead, noOther d clear k h]
  simp [keep, First.read_select, h]

theorem outcome :
    let t := finalState d clear
    enabled t.core.fields = true ∧
    t.core.last.read "cost" = some [some 2] ∧
    read t "cost" = (if clear then some (d.getD 200) else some 7) := by
  obtain ⟨on, rate, _, _, issued⟩ := changedRate d clear
  have active : enabled (finalState d clear).core.fields = true := by
    rw [enabled, unchanged d clear left (by decide), unchanged d clear right (by decide)]
    exact on
  refine ⟨active, ?_, ?_⟩
  · rw [finalState, next, First.step, visible]
    change (Derived.watch (current (updated d clear)).derived
      (updated d clear).core.fields).read "cost" = _
    unfold read at rate
    rw [current, on] at rate
    rw [current, on]
    exact congrArg (fun x => some [x]) rate
  · simp only [read, current, active, Derived.Schema.read, finalRead,
      (firstRequests d clear).1, issued]
    cases clear <;> cases d <;> rfl

end

#print axioms firstRequests
#print axioms changedRate
#print axioms outcome

-- No formula reads cost. Only cost reads rate.
private theorem links (k : String) (expr : Formula Nat)
    (atKey : (graph true).derived.formulas.read k = some expr)
    (key : String) (mem : key ∈ expr.sources) :
    key ≠ "cost" ∧ (k ≠ "cost" → key ≠ "rate") := by
  simp only [graph, chain, List.foldl_cons, List.foldl_nil, Object.read_write_at,
    Object.read_empty] at atKey
  split at atKey <;> try split at atKey <;> try split at atKey <;> try split at atKey
  all_goals simp at atKey
  all_goals subst expr; simp [Unary.asFormula, price] at mem; subst key; simp_all

private theorem sameWatch (x y : Fields Nat)
    (h : ∀ k, k ≠ "cost" → x.read k = y.read k) :
    Derived.watch (graph true).derived x = Derived.watch (graph true).derived y := by
  apply Object.ext
  intro k
  apply Derived.same_subscription
  intro expr atKey key mem
  exact h key (links k expr atKey key mem).1

section
variable (d : Option Nat) (clear : Bool)

private theorem settled (p : Fields Nat) (s : State Nat)
    (stable : First.view p s = s)
    (on : enabled s.core.fields = true)
    (after : enabled (next p s).core.fields = true)
    (same : ∀ k, k ≠ "cost" → (next p s).core.fields.read k = s.core.fields.read k) :
    next p (next p s) = next p s := by
  have graphEq : current (next p s) = current s := by rw [current, current, after, on]
  change First.step (current (next p s)) p (next p s) = next p s
  rw [graphEq]
  refine (First.settled_after_step_iff p s (current s)).mpr ⟨?_, rfl⟩
  change Derived.watch (current s).derived (next p s).core.fields =
    Derived.watch (current s).derived (First.view p s).core.fields
  rw [stable, current, on]
  exact sameWatch _ _ same

theorem fixed :
    next (keep d clear) (finalState d clear) = finalState d clear :=
  settled (keep d clear) (updated d clear) (visible d clear)
    (changedRate d clear).1 (outcome d clear).1 (unchanged d clear)

private theorem distinct {α : Type} (project : State Nat → α) {s t : State Nat} {a b : α}
    (x : project s = a) (y : project t = b) (ne : a ≠ b) : s ≠ t :=
  fun eq => ne (x.symm.trans ((congrArg project eq).trans y))

theorem pending :
    edit clear ≠ hidden d clear ∧ hidden d clear ≠ back d clear ∧
    back d clear ≠ updated d clear ∧ updated d clear ≠ finalState d clear := by
  let gate := fun s : State Nat => enabled s.core.fields
  let prior := fun s : State Nat => s.core.last.read "cost"
  have off := (disappears d clear).2.2.2.1
  have record := (changedRate d clear).2.2.1
  exact ⟨distinct gate (disappears d clear).1 off (by decide),
    distinct gate off (reappears d clear).2.2.1 (by decide),
    distinct prior (reappears d clear).2.2.2.1 record (by decide),
    distinct prior record (outcome d clear).2.1 (by decide)⟩

theorem release : Inject.Ordered.step (current (finalState d clear)) (finalState d clear) =
    finalState d clear :=
  ((First.fixed_iff (keep d clear) (finalState d clear)
    (current (finalState d clear))).mp (fixed d clear)).2

end

#print axioms fixed
#print axioms pending
#print axioms release

private def setRate (s : State Nat) (n : Nat) :=
  {s with core := Derived.setValue s.core "rate" (.number n)}

/-- Any active fixed point in this schema responds to a later edit of rate.
    The old cost and its origin are unrestricted. -/
theorem later (s : State Nat) (on : enabled s.core.fields = true)
    (rest : Inject.Ordered.step (current s) s = s)
    (n : Nat) (diff : read s "rate" ≠ some n) :
    let t := setRate s n
    let u := next Object.empty t
    request t "cost" = some (num (n * 100)) ∧
    read u "cost" = some (n * 100) ∧
    t ≠ u ∧ next Object.empty u = u := by
  let t := setRate s n
  let u := next Object.empty t
  have active : enabled t.core.fields = true := by
    simp only [t, setRate, Derived.setValue, enabled,
      Object.read_write_of_ne _ _ _ (show left ≠ "rate" by decide),
      Object.read_write_of_ne _ _ _ (show right ≠ "rate" by decide)]
    exact on
  rw [current, on] at rest
  have watched := (Derived.fixed_iff _ _).mp ((Inject.Ordered.fixed_iff _ _).mp rest).1
  have graphT : current t = graph true := by rw [current, active]
  have prior : t.core.last.read "cost" = some [read s "rate"] := by
    change s.core.last.read "cost" = _
    rw [← watched, read, current, on]
    rfl
  have issue : request t "cost" = some (num (n * 100)) := by
    unfold request
    rw [graphT]
    unfold read at prior diff
    rw [current, on] at prior diff
    exact Derived.fire_changed (graph true).derived t.core "cost" price.asFormula
      s.core.fields rfl prior ⟨"rate", by simp [Unary.asFormula, price], diff⟩
  have written (k : String) : u.core.fields.read k =
      (request t k).getD (t.core.fields.read k) := by
    rw [show u = First.step (current t) Object.empty t from rfl, First.step_empty, graphT]
    unfold request
    rw [graphT]
    exact Derived.read_step _ _ _
  have same (k : String) (h : k ≠ "cost") : u.core.fields.read k = t.core.fields.read k := by
    have skip : request t k = none := by
      rw [request, graphT]
      apply Derived.skip_unchanged
      change _ = s.core.last.read k
      rw [← watched]
      apply Derived.same_subscription
      intro expr atKey key mem
      exact Object.read_write_of_ne _ _ _ ((links k expr atKey key mem).2 h)
    rw [written, skip]
    rfl
  have after : enabled u.core.fields = true := by
    rw [enabled, same left (by decide), same right (by decide)]
    exact active
  have record : u.core.last.read "cost" = some [some n] := by
    rw [show u = First.step (current t) Object.empty t from rfl, First.step_empty, graphT]
    rfl
  refine ⟨issue, ?_, distinct (fun x => x.core.last.read "cost") prior record
    (by simpa using diff), settled _ t (First.view_empty _) active after same⟩
  change read u "cost" = _
  simp only [read, current, after, Derived.Schema.read, written, issue]
  rfl

theorem afterRelease (d : Option Nat) (clear : Bool) (n : Nat) (diff : n ≠ 2) :
    let t := setRate (finalState d clear) n
    let u := next Object.empty t
    request t "cost" = some (num (n * 100)) ∧ read u "cost" = some (n * 100) ∧
    t ≠ u ∧ next Object.empty u = u := by
  apply later _ (outcome d clear).1 (release d clear)
  have rate := (changedRate d clear).2.1
  unfold read at rate ⊢
  rw [current, (changedRate d clear).1] at rate
  rw [current, (outcome d clear).1, Derived.Schema.read, unchanged d clear "rate" (by decide)]
  exact fun eq => diff (Option.some.inj (eq.symm.trans rate))

#print axioms later
#print axioms afterRelease

private def showNum (n : Option Nat) := (n.map toString).getD "undefined"

private def row (label : String) (wave : Nat) (s : State Nat) :=
  let cell := fun k => showNum (read s k)
  let write := fun k => ((request s k).map fun raw => showNum (numericReading rule raw)).getD "-"
  let last := ((s.core.last.read "cost").map fun xs => showNum xs.head?.join).getD "off"
  let cost := if enabled s.core.fields then cell "cost" else "inactive"
  "| " ++ String.intercalate " | " [label, toString wave, cell "source", cell "copy",
    cell "lag", cell "rate", cost, showNum (numericReading rule (s.core.fields.read "cost")),
    last, write "copy", write "lag", write "rate", write "cost"] ++ " |"

-- Reuse computed readings when printing the trace.
private def cache (s : State Nat) : State Nat :=
  let fields := ["source", "copy", "lag", "rate", "cost"].foldl
    (fun o k => o.write k (o.read k)) s.core.fields
  let last := ["copy", "lag", "rate", "cost"].foldl
    (fun o k => o.write k (o.read k)) s.core.last
  {s with core := {fields, last}}

private theorem cache_eq (s : State Nat) : cache s = s := by simp [cache]

private def trace (d : Option Nat) (clear : Bool) :=
  let s := cache (edit clear)
  let t := cache (advance d s)
  let u := cache (advance d t)
  let p := First.select (current u).derived (· == "cost") u.core.fields
  let v := cache (next p u)
  let w := cache (next p v)
  let laterEdit := setRate w 3
  [s, t, u, v, w, laterEdit, cache (next Object.empty laterEdit)]

theorem trace_eq (d : Option Nat) (clear : Bool) :
    trace d clear = [edit clear, hidden d clear, back d clear, updated d clear, finalState d clear,
      setRate (finalState d clear) 3, next Object.empty (setRate (finalState d clear) 3)] := by
  simp only [trace, cache_eq]
  rfl

#print axioms trace_eq

private def rows (label : String) (d : Option Nat) (clear : Bool) :=
  (trace d clear).zipIdx.map fun (s, i) =>
    if i < 5 then row (if i = 0 then label else "") i s
    else row (if i = 5 then "rate.setValue(3)" else "") (i - 5) s

#eval IO.println (String.intercalate "\n" (
  ["| input | wave | source | copy | lag | rate | cost | stored cost | last rate | write copy | write lag | write rate | write cost |",
   "| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |",
   row "initial" 0 load, row "" 1 initial] ++
  rows "A. omit" (some fallback) false ++ rows "B. clear" (some fallback) true ++
  rows "C. clear, no default" none true))

end Checks.Scenes.Reentry
