import Checks.Recurrence.AfterWrite.Comparison

namespace Checks.Recurrence.AfterWrite.Observations

open Wave.Algebra Wave.Schema.Controls Wave.Recurrence Checks.Schema.Activity

variable {N : Type} [DecidableEq N]

-- The order and the targets may be arbitrary. Once the source records
-- agree, each active handler contributes the empty overlay.
theorem idle (c : Derived.Schema N) (s : Derived.State N) (base : Fields N)
    (hs : List (Inject.Handler N)) (prior : String → Option (Option N))
    (same : ∀ h ∈ hs, prior h.source =
      if c.active h.source then some (c.read s.fields h.source) else none) :
    hs.foldl (fun f h => if c.active h.source then
      f.overlay (Inject.writes ⟨c, h⟩ ⟨s, prior h.source⟩) else f) base = base := by
  induction hs with
  | nil => rfl
  | cons h hs ih =>
    rw [List.foldl_cons]
    have skip : (if c.active h.source then
        base.overlay (Inject.writes ⟨c, h⟩ ⟨s, prior h.source⟩) else base) = base := by
      split
      · rename_i on
        rw [Inject.skip_unchanged, Object.overlay_empty]
        exact (same h (by simp)).trans (ite_eq_left on)
      · rfl
    rw [skip]
    exact ih fun j hj => same j (List.mem_cons_of_mem _ hj)

variable {g : Schema N} (defaults : Fields N) (s : State g) (p : Fields N)

-- Use the projection of the calculation on fields and subscriptions.
-- Check source observations separately, never through a compressed slot.
theorem fixed_iff (prior : String → Option (Option N))
    (ready : First.view p s.data = s.data)
    (support : ∀ k, active g.gates s.flags k = false → p.read k = none) :
    let c := (current g s).derived
    let d := Derived.step c s.data.core
    let fields := g.handlers.foldl (fun f h => if c.active h.source then
      f.overlay (Inject.writes ⟨c, h⟩ ⟨s.data.core, prior h.source⟩) else f) d.fields
    let data := {s.data with core := {d with fields}}
    let t := finish g s.flags (First.view p data)
    let u := Transition.complete defaults s t
    let seen := fun k => if c.active k then some (c.read s.data.core.fields k) else none
    (u.data.core = s.data.core ∧ u.flags = s.flags ∧
      Transition.carry defaults s t p = p ∧
      g.handlers.map (fun h => prior h.source) = g.handlers.map (fun h => seen h.source)) ↔
    evaluate g.rule g.gates s.data.core.fields s.flags = s.flags ∧
      Derived.watch c s.data.core.fields = s.data.core.last ∧
      ∀ h ∈ g.handlers, prior h.source = seen h.source := by
  intro c d fields data t u seen
  have cmp := Comparison.originals_iff defaults s p data ready support
  rw [List.map_eq_map_iff]
  constructor
  · rintro ⟨core, flags, held, sources⟩
    have stable := (cmp.mp ⟨congrArg Derived.State.fields core, flags, held⟩).1
    exact ⟨stable, congrArg Derived.State.last core, sources⟩
  · rintro ⟨stable, watch, sources⟩
    have plain : d = s.data.core := (Derived.fixed_iff c s.data.core).mpr watch
    have unchanged : fields = s.data.core.fields :=
      (idle c s.data.core d.fields g.handlers prior sources).trans
        (congrArg Derived.State.fields plain)
    obtain ⟨eq, flags, held⟩ := cmp.mpr
      ⟨stable, fun k _ _ => congrArg (fun f => f.read k) unchanged⟩
    refine ⟨?_, flags, held, sources⟩
    change Derived.State.mk u.data.core.fields (Derived.watch c s.data.core.fields) =
      Derived.State.mk s.data.core.fields s.data.core.last
    rw [eq, watch]

-- Project the test onto the existing baseline and the existing one-source
-- experiment. The baseline matters when no injections have been declared.
theorem components_iff (prior : String → Option (Option N)) :
    let c := (current g s).derived
    (evaluate g.rule g.gates s.data.core.fields s.flags = s.flags ∧
      Derived.watch c s.data.core.fields = s.data.core.last ∧
      ∀ h ∈ g.handlers, prior h.source =
        if c.active h.source then some (c.read s.data.core.fields h.source) else none) ↔
    (let base : State {g with handlers := []} := ⟨⟨s.data.core, []⟩, s.flags⟩
     step _ base = base) ∧
    ∀ h ∈ g.handlers,
      let one : State ⟨g.rule, g.gates, g.formulas, [h]⟩ :=
        ⟨⟨s.data.core, (prior h.source).toList⟩, s.flags⟩
      Single.step one = one := by
  intro c
  have record (h : Inject.Handler N) :
      (prior h.source).toList =
        (if c.active h.source then [c.read s.data.core.fields h.source] else []) ↔
      prior h.source =
        (if c.active h.source then some (c.read s.data.core.fields h.source) else none) := by
    cases c.active h.source <;> cases prior h.source <;> simp
  dsimp only
  rw [AfterWrite.fixed_iff]
  constructor
  · rintro ⟨flags, last, seen⟩
    refine ⟨⟨flags, last, rfl⟩, ?_⟩
    intro h mem
    apply (Single.fixed_iff _).mpr
    exact ⟨flags, last, (record h).mpr (seen h mem)⟩
  · rintro ⟨⟨flags, last, _⟩, all⟩
    refine ⟨flags, last, ?_⟩
    intro h mem
    exact (record h).mp ((Single.fixed_iff _).mp (all h mem)).2.2

#print axioms idle
#print axioms fixed_iff
#print axioms components_iff

end Checks.Recurrence.AfterWrite.Observations
