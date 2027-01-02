import Checks.Recurrence.AfterWrite.Selected

namespace Checks.Recurrence.AfterWrite.Selected

open Wave.Algebra Wave.Schema Wave.Schema.Controls Wave.Recurrence

variable {N I J : Type} (keys : List String)

-- A frozen request per target. Even a repeated key would be harmless
-- here, as the payload does not see the partially written object.
theorem write_each (ask : String → Option (Option N)) (fields : Fields N) (k : String) :
    let put := fun (f : Fields N) key => match ask key with
      | none => f
      | some v => f.write key (v.map Value.number)
    (keys.foldl put fields).read k =
      if k ∈ keys then ((ask k).map (Option.map Value.number)).getD (fields.read k)
      else fields.read k := by
  intro put
  induction keys generalizing fields with
  | nil => simp
  | cons j js ih =>
    rw [List.foldl_cons, ih]
    by_cases eq : k = j
    · subst j
      cases h : ask k <;> simp [put, h]
    · cases h : ask j <;> simp [put, h, Object.read_write_at, eq]

variable [DecidableEq N] [DecidableEq I] [DecidableEq J]
    (c : Derived.Schema N) (core : Derived.State N)
    (formula : String → Option I) (expr : String → I → Formula N)
    (handler : String → Option J)
    (body : String → J → Option N → Inject.RootValue N → Inject.Ordered.Batch N)

-- Specialization to fixed formulas, including arbitrary prior tuples.
theorem formula_projection
    (present : ∀ k, c.formulas.read k = (formula k).map (expr k))
    (cover : ∀ k, formula k ≠ none → k ∈ keys) :
    let last := fun k => (core.last.read k).bind fun xs => (formula k).map fun i => (i, xs)
    let ask := fun k => (formula k).bind fun i =>
      answer (fun z => (expr k z.1).eval z.2) (last k)
        (i, (expr k i).readings (c.read core.fields))
        (Lifecycle.observe c.rule (c.active k) (core.fields.read k))
    let put := fun (f : Fields N) k => match ask k with
      | none => f
      | some v => f.write k (v.map Value.number)
    keys.foldl put core.fields = (Derived.step c core).fields := by
  intro last ask put
  apply Object.ext
  intro k
  rw [write_each keys ask core.fields k, Derived.read_step, Derived.request, present]
  cases h : formula k with
  | none => simp [ask, h]
  | some i =>
    have mem := cover k (by simp [h])
    cases old : core.last.read k <;> simp [mem, ask, last, old, h, answer]

-- An entirely empty history is the first call. Otherwise the same
-- ordered sources were observed before, including missing values.
theorem handler_projection (old : Option (String → Option N)) (start : Fields N) :
    let hs := keys.filterMap fun k => (handler k).map fun j => (⟨k, body k j⟩ : Inject.Handler N)
    let prior := (old.map fun f => hs.map fun h => f h.source).getD []
    let last := fun k => old.bind fun f => (handler k).map fun j => (j, f k)
    let put := fun (fields : Fields N) k => match handler k with
      | none => fields
      | some j =>
        if last k = some (j, c.read core.fields k) then fields
        else fields.overlay (body k j (c.read core.fields k) (c.read core.fields))
    keys.foldl put start = (Inject.Ordered.collect c core hs prior).foldl Object.overlay start := by
  induction keys generalizing start with
  | nil => rfl
  | cons k ks ih =>
    cases h : handler k <;> cases old <;>
      simp [h, Inject.Ordered.collect, Inject.writes, Inject.fires, Inject.reading,
        Inject.rootValue] at ih ⊢ <;> try apply ih
    split <;> simp_all

theorem fixed_selection
    (present : ∀ k, c.formulas.read k = (formula k).map (expr k))
    (cover : ∀ k, formula k ≠ none → k ∈ keys) (old : Option (String → Option N)) :
    let hs := keys.filterMap fun k => (handler k).map fun j => (⟨k, body k j⟩ : Inject.Handler N)
    let prior := (old.map fun f => hs.map fun h => f h.source).getD []
    let lastF := fun k => (core.last.read k).bind fun xs => (formula k).map fun i => (i, xs)
    let lastH := fun k => old.bind fun f => (handler k).map fun j => (j, f k)
    propose (fun _ => c.rule) c.active core.fields keys formula expr handler body lastF lastH =
      (Inject.Ordered.step ⟨c, hs⟩ ⟨core, prior⟩).core.fields := by
  intro hs prior lastF lastH
  unfold propose
  dsimp only
  have eq := formula_projection keys c core formula expr present cover
  dsimp only at eq
  refine Eq.trans ?_ (handler_projection keys c core handler body old (Derived.step c core).fields)
  exact congrArg (fun start : Fields N =>
    keys.foldl (fun fields k => match handler k with
      | none => fields
      | some j =>
        if lastH k = some (j, c.read core.fields k) then fields
        else fields.overlay (body k j (c.read core.fields k) (c.read core.fields))) start) eq

-- Recover the exact stored result at any key without allocating a
-- list of active handlers. Both a skipped write and deletion occur.
theorem per_key (rule : String → Interpretation N) (live : String → Bool) (raw : Fields N)
    (lastF : String → Option (I × List (Option N)))
    (lastH : String → Option (J × Option N)) (k : String) :
    let read := fun k => observedNumber (rule k) (live k) (raw.read k)
    let ask := fun x => (formula x).bind fun i =>
      answer (fun z => (expr x z.1).eval z.2) (lastF x) (i, (expr x i).readings read)
        (Lifecycle.observe (rule x) (live x) (raw.read x))
    let base := if k ∈ keys then ((ask k).map (Option.map Value.number)).getD
      (raw.read k) else raw.read k
    let sent := fun x => (handler x).bind fun j =>
      if lastH x = some (j, read x) then none else (body x j (read x) read).read k
    (propose rule live raw keys formula expr handler body lastF lastH).read k =
      ((keys.filterMap sent).getLast?).getD base := by
  intro read ask base sent
  let put := fun (fields : Fields N) x => match ask x with
    | none => fields
    | some v => fields.write x (v.map Value.number)
  let inject := fun (fields : Fields N) x => match handler x with
    | none => fields
    | some j =>
      if lastH x = some (j, read x) then fields
      else fields.overlay (body x j (read x) read)
  have sentAt (fields : Fields N) (x : String) :
      (inject fields x).read k = (sent x).getD (fields.read k) := by
    cases h : handler x with
    | none => simp [inject, sent, h]
    | some j =>
      by_cases same : lastH x = some (j, read x) <;>
        simp [inject, sent, h, same, Object.read_overlay]
  have result (xs : List String) (fields : Fields N) :
      (xs.foldl inject fields).read k = ((xs.filterMap sent).getLast?).getD (fields.read k) := by
    induction xs generalizing fields with
    | nil => rfl
    | cons x xs ih =>
      rw [List.foldl_cons, ih, sentAt, List.filterMap_cons]
      cases sent x <;> cases xs.filterMap sent <;> rfl
  change (keys.foldl inject (keys.foldl put raw)).read k = _
  rw [result]
  exact congrArg ((keys.filterMap sent).getLast?.getD) (write_each keys ask raw k)

-- A local invariant needs only the incoming value and all possible
-- payloads at that key. No prediction of which handler will fire.
theorem preserves (rule : String → Interpretation N) (live : String → Bool) (raw : Fields N)
    (lastF : String → Option (I × List (Option N)))
    (lastH : String → Option (J × Option N)) (k : String) (P : Option (Value N) → Prop)
    (before : P (raw.read k))
    (derived : ∀ i, formula k = some i → ∀ v : Option N, P (v.map Value.number))
    (injected : ∀ x ∈ keys, ∀ j, handler x = some j → ∀ v root y,
      (body x j v root).read k = some y → P y) :
    P ((propose rule live raw keys formula expr handler body lastF lastH).read k) := by
  have last {A : Type} (xs : List A) (f : A → Option (Option (Value N)))
      (base : Option (Value N)) (init : P base)
      (each : ∀ x ∈ xs, ∀ y, f x = some y → P y) :
      P (((xs.filterMap f).getLast?).getD base) := by
    cases h : (xs.filterMap f).getLast? with
    | none => exact init
    | some y =>
      obtain ⟨x, mem, issued⟩ := List.mem_filterMap.mp (List.mem_of_getLast? h)
      exact each x mem y issued
  rw [per_key]
  apply last
  · dsimp only
    split
    · cases h : formula k with
      | none => exact before
      | some i =>
        simp only [Option.bind_some]
        cases answer _ (lastF k) _ _ with
        | none => exact before
        | some v => exact derived i h v
    · exact before
  · intro x mem y issued
    obtain ⟨j, chosen, eq⟩ := Option.bind_eq_some_iff.mp issued
    split at eq
    · contradiction
    · exact injected x mem j chosen _ _ y eq

#print axioms preserves
#print axioms per_key
#print axioms write_each
#print axioms formula_projection
#print axioms handler_projection
#print axioms fixed_selection

end Checks.Recurrence.AfterWrite.Selected
