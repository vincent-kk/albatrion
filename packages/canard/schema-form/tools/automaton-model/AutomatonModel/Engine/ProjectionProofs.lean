import AutomatonModel.Engine.ShapeProofs

namespace AutomatonModel.Engine
open Shape (Slot)

theorem Work.raw_cells_for_place (F : Form) (w : Work) (unique : ((w.project F).map Place.slot).Nodup)
    (p : Place) (present : p ∈ w.project F) :
    (w.publicationStore (w.project F)).cell p.slot =
      (w.state.selectedCell w.overlay p.slot p.lineage).map (adoptCell (w.project F) p.slot) := by
  rw [Work.cell_publicationStore, Work.chosenCell, findPlace_of_mem unique present]

theorem Work.raw_members_for_place (F : Form) (w : Work) (unique : ((w.project F).map Place.slot).Nodup)
    (p : Place) (present : p ∈ w.project F) :
    (w.publicationStore (w.project F)).members p.slot = w.state.selectedMembers w.overlay p.slot p.lineage := by
  unfold State.members State.selectedMembers
  rw [w.raw_cells_for_place F unique p present]
  cases w.state.selectedCell w.overlay p.slot p.lineage <;> rfl

private theorem Work.old_lifetime_is_current (F : Form) (w : Work)
    (unique : ((w.project F).map Place.slot).Nodup) (p : Place) (present : p ∈ w.project F)
    (holder : Lifetime) (mem : holder ∈ (w.publicationStore (w.project F)).lifetimes)
    (slot : holder.slot = p.slot) : holder.kind = p.kind := by
  simp only [Work.publicationStore, List.mem_append, List.mem_map, List.mem_filter] at mem
  rcases mem with ⟨q, q_present, rfl⟩ | ⟨old, kept⟩
  · have a := findPlace_of_mem unique q_present
    change q.slot = p.slot at slot
    rw [slot, findPlace_of_mem unique present] at a
    cases a
    rfl
  · have live : (w.project F).any (·.slot == holder.slot) = true :=
      List.any_eq_true.mpr ⟨p, present, beq_iff_eq.mpr slot.symm⟩
    simp [live] at kept

theorem Work.published_no_replacement (F : Form) (w : Work)
    (unique : ((w.project F).map Place.slot).Nodup) (p : Place) (present : p ∈ w.project F) :
    (w.publish (w.project F)).replacementScope p.lineage = [] := by
  unfold State.replacementScope
  apply List.filter_eq_nil_iff.mpr
  intro owner onPath
  obtain ⟨q, selected, eq⟩ := F.project_owners w.state w.overlay p present owner onPath
  subst owner
  unfold State.replaces
  intro changed
  obtain ⟨holder, member, replaces⟩ := List.any_eq_true.mp changed
  have original := (List.mem_filter.mp member).1
  have matched := Bool.and_eq_true_iff.mp replaces
  have slot := beq_iff_eq.mp (Bool.and_eq_true_iff.mp matched.1).1
  have kind := w.old_lifetime_is_current F unique q selected holder original slot
  have neq := bne_iff_ne.mp matched.2
  exact neq kind

theorem Work.published_cell_for_place (F : Form) (w : Work)
    (unique : ((w.project F).map Place.slot).Nodup) (p : Place) (present : p ∈ w.project F)
    (member : (w.publicationStore (w.project F)).hasMembership p.slot = true) :
    (w.publish (w.project F)).selectedCell {} p.slot p.lineage =
      (w.state.selectedCell w.overlay p.slot p.lineage).map (adoptCell (w.project F) p.slot) := by
  -- Unfold only the published selection; the right-hand view retains its replacement scope.
  change (if ((w.publish (w.project F)).replacementScope p.lineage).isEmpty then
      (w.publish (w.project F)).cell p.slot else _) = _
  rw [w.published_no_replacement F unique p present]
  simp only [List.isEmpty_nil, ite_true, Work.publish, State.cell_endUnlisted, member]
  exact w.raw_cells_for_place F unique p present

theorem Work.published_members_for_place (F : Form) (w : Work)
    (unique : ((w.project F).map Place.slot).Nodup) (p : Place) (present : p ∈ w.project F)
    (member : (w.publicationStore (w.project F)).hasMembership p.slot = true) :
    (w.publish (w.project F)).selectedMembers {} p.slot p.lineage =
      w.state.selectedMembers w.overlay p.slot p.lineage := by
  unfold State.selectedMembers
  rw [w.published_cell_for_place F unique p present member]
  cases w.state.selectedCell w.overlay p.slot p.lineage <;> rfl

theorem Work.published_readCell (F : Form) (w : Work)
    (unique : ((w.project F).map Place.slot).Nodup) (p : Place) (present : p ∈ w.project F)
    (member : (w.publicationStore (w.project F)).hasMembership p.slot = true) :
    (w.publish (w.project F)).readCell {} p = w.state.readCell w.overlay p := by
  unfold State.readCell
  rw [w.published_cell_for_place F unique p present member]
  cases w.state.selectedCell w.overlay p.slot p.lineage <;> rfl

private theorem Form.select_pruned (F : Form) (s : State) (slot : Slot) (index : Nat)
    (member : s.hasMembership slot = true) : F.select s.endUnlisted slot index = F.select s slot index := by
  unfold Form.select
  cases F.declarations[index]? with
  | none => rfl
  | some d =>
    dsimp only [Option.any]
    congr 1
    apply Bool.eq_iff_iff.mpr
    constructor
    · intro h
      obtain ⟨g, mem, agrees⟩ := List.any_eq_true.mp h
      exact List.any_eq_true.mpr ⟨g, (List.mem_filter.mp mem).1, agrees⟩
    · intro h
      obtain ⟨g, mem, agrees⟩ := List.any_eq_true.mp h
      have eq := beq_iff_eq.mp (Bool.and_eq_true_iff.mp (Bool.and_eq_true_iff.mp agrees).1).1
      exact List.any_eq_true.mpr ⟨g, List.mem_filter.mpr ⟨mem, eq.symm ▸ member⟩, agrees⟩

private theorem Form.selected_congr (F : Form) (select other : Slot → Nat → Bool) (slot : Slot)
    (pattern : Pattern) (owners : List Lifetime) (same : ∀ index, select slot index = other slot index) :
    F.selected select slot pattern owners = F.selected other slot pattern owners := by
  unfold Form.selected
  simp only [same]

private theorem Form.itemBranch_member (F : Form) (w : Work) (p : Place) (array : Slot)
    (number : Nat) (edge : Step) (h : (Slot.item array number, edge) ∈ F.childPlaces w.state w.overlay p) :
    number ∈ w.state.selectedMembers w.overlay p.slot p.lineage := by
  unfold Form.childPlaces at h
  split at h
  · simp at h
  unfold Form.branchChildren at h
  dsimp only at h
  split at h
  · obtain ⟨_, _, eq⟩ := List.mem_map.mp h
    cases congrArg Prod.fst eq
  · rcases List.mem_append.mp h with real | vacant
    · obtain ⟨⟨id, position⟩, hit, eq⟩ := List.mem_map.mp real
      have ids := (Shape.Slot.item.inj (congrArg Prod.fst eq)).2
      dsimp only at ids
      subst id
      have mem : number ∈ ((w.state.selectedMembers w.overlay p.slot p.lineage).zipIdx.map Prod.fst) :=
        List.mem_map.mpr ⟨(number, position), hit, rfl⟩
      rwa [List.zipIdx_map_fst] at mem
    · obtain ⟨_, _, eq⟩ := List.mem_map.mp vacant
      cases congrArg Prod.fst eq
  · simp at h

private theorem Work.publication_child_member (F : Form) (w : Work)
    (unique : ((w.project F).map Place.slot).Nodup) (p : Place) (present : p ∈ w.project F)
    (parent : (w.publicationStore (w.project F)).hasMembership p.slot = true)
    (branch : Slot × Step) (h : branch ∈ F.childPlaces w.state w.overlay p) :
    (w.publicationStore (w.project F)).hasMembership branch.1 = true := by
  have owns := F.childPlaces_owner w.state w.overlay p branch h
  obtain ⟨slot, edge⟩ := branch
  cases slot with
  | root => simp [ownerOf] at owns
  | prop owner key | vacant owner key =>
    simp only [ownerOf, Option.some.injEq] at owns
    subst owner
    exact parent
  | item array number =>
    simp only [ownerOf, Option.some.injEq] at owns
    subst array
    have listed := F.itemBranch_member w p p.slot number edge h
    change ((w.publicationStore (w.project F)).members p.slot).contains number &&
      (w.publicationStore (w.project F)).hasMembership p.slot = true
    rw [w.raw_members_for_place F unique p present]
    exact Bool.and_eq_true_iff.mpr ⟨List.contains_iff_mem.mpr listed, parent⟩

private theorem flatMap_congr_mem {α β : Type} (xs : List α) (left right : α → List β)
    (eq : ∀ a ∈ xs, left a = right a) : xs.flatMap left = xs.flatMap right := by
  induction xs with
  | nil => rfl
  | cons a rest ih =>
    simp only [List.flatMap_cons, eq a List.mem_cons_self]
    rw [ih (fun b mem => eq b (List.mem_cons_of_mem _ mem))]

theorem Work.publication_shape (F : Form) (w : Work)
    (unique : ((w.project F).map Place.slot).Nodup) :
    F.project (w.publish (w.project F)) = w.project F ∧
      ∀ p ∈ w.project F, (w.publicationStore (w.project F)).hasMembership p.slot = true := by
  let raw := w.publicationStore (w.project F)
  let output := w.publish (w.project F)
  have walk : ∀ fuel slot pattern owners,
      raw.hasMembership slot = true →
      (∀ p ∈ F.expandWithin w.state w.overlay (F.select w.state) fuel slot pattern owners,
        p ∈ w.project F) →
      F.expandWithin output {} (F.select output) fuel slot pattern owners =
        F.expandWithin w.state w.overlay (F.select w.state) fuel slot pattern owners ∧
      (∀ p ∈ F.expandWithin w.state w.overlay (F.select w.state) fuel slot pattern owners,
        raw.hasMembership p.slot = true) := by
    intro fuel
    induction fuel with
    | zero => simp [Form.expandWithin]
    | succ fuel ih =>
      intro slot pattern owners member includes
      unfold Form.expandWithin at includes ⊢
      split at includes
      · simp_all
      · rename_i inside
        simp only [ite_eq_right inside]
        have selection := F.selected_congr (F.select output) (F.select w.state)
          slot pattern owners (fun index => F.select_pruned raw slot index member)
        rw [selection]
        cases chosen : F.selected (F.select w.state) slot pattern owners with
        | none => simp
        | some p =>
          simp only [chosen] at includes
          have chosen_at := (F.selected_at _ _ _ _ _ chosen).1
          have present := includes p List.mem_cons_self
          have arrayMember : raw.hasMembership p.slot = true := chosen_at.symm ▸ member
          have eqMembers := w.published_members_for_place F unique p present arrayMember
          have eqLayout : output.layout {} p = w.state.layout w.overlay p := by
            unfold State.layout
            rw [w.published_cell_for_place F unique p present arrayMember]
            cases w.state.selectedCell w.overlay p.slot p.lineage <;> rfl
          have children : F.childPlaces output {} p = F.childPlaces w.state w.overlay p := by
            unfold Form.childPlaces
            split
            · rfl
            unfold Form.branchChildren
            dsimp only
            change output.selectedMembers {} p.slot p.lineage = _ at eqMembers
            rw [eqLayout]
            split
            · rfl
            · rw [eqMembers]
            · rfl
          have descend (branch : Slot × Step) (listed : branch ∈ F.childPlaces w.state w.overlay p) :=
            ih branch.1 (pattern ++ [branch.2]) p.lineage
              (w.publication_child_member F unique p present arrayMember branch listed)
              (fun child seen => includes child (List.mem_cons_of_mem _ (List.mem_flatMap.mpr ⟨branch, listed, seen⟩)))
          constructor
          · dsimp only
            rw [children]
            congr 1
            exact flatMap_congr_mem _ _ _ (fun branch listed => (descend branch listed).1)
          · intro child h
            rcases List.mem_cons.mp h with rfl | inChildren
            · exact arrayMember
            · obtain ⟨branch, listed, seen⟩ := List.mem_flatMap.mp inChildren
              exact (descend branch listed).2 child seen
  exact walk (F.depth + 1) .root [] [] rfl (fun _ member => member)

theorem Work.publication_live (F : Form) (w : Work)
    (unique : ((w.project F).map Place.slot).Nodup) :
    (w.publish (w.project F)).live = w.project F :=
  List.filter_eq_self.mpr (w.publication_shape F unique).2

theorem Work.publication_readPlace (F : Form) (w : Work)
    (unique : ((w.project F).map Place.slot).Nodup) (p : Place) (present : p ∈ w.project F) :
    (w.publish (w.project F)).readPlace p = w.state.readPlace p w.overlay := by
  have member := (w.publication_shape F unique).2 p present
  unfold State.readPlace
  rw [w.published_cell_for_place F unique p present member]
  cases w.state.selectedCell w.overlay p.slot p.lineage <;> rfl

theorem Work.publication_sources (F : Form) (w : Work)
    (unique : ((w.project F).map Place.slot).Nodup) (compose) :
    foldSources compose (w.project F) ((w.publish (w.project F)).readCell {})
      (w.publish (w.project F)).rawOwn (w.publish (w.project F)).rawItem =
    foldSources compose (w.project F) (w.state.readCell w.overlay) (w.state.withPacks w.overlay).rawOwn (w.state.withPacks w.overlay).rawItem := by
  let projected := w.project F
  let committed := w.publish projected
  have same (p : Place) (present : p ∈ projected) :
      committed.readCell {} p = w.state.readCell w.overlay p :=
    w.published_readCell F unique p present ((w.publication_shape F unique).2 p present)
  have own : committed.rawOwn = (w.state.withPacks w.overlay).rawOwn := by
    funext slot cell
    cases cell <;> rfl
  have items : committed.rawItem = (w.state.withPacks w.overlay).rawItem := rfl
  rw [own, items]
  unfold foldSources
  let produce (p : Place) (source : Option ReadCell) (children : List (Slot × Composed)) :=
    (p.slot, ⟨compose p source ((w.state.withPacks w.overlay).rawOwn p.slot source) (w.state.withPacks w.overlay).rawItem children, Kind.nodeType p.accepted⟩) :: children
  have fold (places : List Place) (covers : ∀ p ∈ places, p ∈ projected) :
      places.foldr (fun p => produce p (committed.readCell {} p)) [] =
      places.foldr (fun p => produce p (w.state.readCell w.overlay p)) [] := by
    induction places with
    | nil => rfl
    | cons p rest ih =>
      simp only [List.foldr_cons, same p (covers p List.mem_cons_self)]
      rw [ih (fun child present => covers child (List.mem_cons_of_mem _ present))]
  exact fold projected (fun _ found => found)

theorem Work.publication_outputs (F : Form) (w : Work)
    (unique : ((w.project F).map Place.slot).Nodup) :
    (w.publish (w.project F)).outputs (w.project F) = w.state.outputs (w.project F) w.overlay :=
  congrArg composedValues (w.publication_sources F unique composePlace)

theorem Work.publication_read (F : Form) (w : Work)
    (unique : ((w.project F).map Place.slot).Nodup) (slot : Slot) (reference : Ref) :
    (w.publish (w.project F)).read (w.project F) slot reference = w.read (w.project F) slot reference := by
  let projected := w.project F
  let committed := w.publish projected
  have readCell (p : Place) (found : p ∈ projected) :
      committed.readCell {} p = w.state.readCell w.overlay p :=
    w.published_readCell F unique p found ((w.publication_shape F unique).2 p found)
  have outputAddress (atSlot : Slot) :
      committed.outputAddress projected {} atSlot = w.state.outputAddress projected w.overlay atSlot := by
    unfold State.outputAddress
    congr 1
    funext owner
    cases found : projected.find? (·.slot == owner) with
    | none => rfl
    | some p =>
      have present := List.mem_of_find?_eq_some found
      have matched := List.find?_some found
      change (p.slot == owner) = true at matched
      have same : p.slot = owner := beq_iff_eq.mp matched
      change committed.selectedMembers {} owner p.lineage = w.state.selectedMembers w.overlay owner p.lineage
      rw [← same]
      exact w.published_members_for_place F unique p present ((w.publication_shape F unique).2 p present)
  have visible (up : Nat) (path : List AddressStep) :
      committed.readPublished projected slot up path {} = w.state.readPublished projected slot up path w.overlay := by
    unfold State.readPublished State.readAtOutput State.publishedFrom
    rw [show committed.outputs projected = _ from w.publication_outputs F unique, outputAddress]
  have sources : committed.hostSources projected {} = w.state.hostSources projected w.overlay :=
    congrArg composedValues (w.publication_sources F unique _)
  have raw (atSlot : Slot) :
      readStored committed projected atSlot {} = readStored w.state projected atSlot w.overlay := by
    unfold readStored
    rw [sources]
    cases found : projected.find? (·.slot == atSlot) with
    | none => rfl
    | some p =>
      dsimp only [Option.bind]
      rw [readCell p (List.mem_of_find?_eq_some found)]
      cases w.state.readCell w.overlay p <;> rfl
  have host : readHost committed projected slot {} = readHost w.state projected slot w.overlay := by
    unfold readHost
    rw [sources]
  cases reference with
  | value up path => exact visible up (path.map .property)
  | atValue up path => exact visible up path
  | typeValue up path =>
    change (if committed.outputAddress projected {} slot ==
        committed.outputAddress projected {} (climb up slot) ++ path then
          readStored committed projected slot {} else committed.readPublished projected slot up path {}) =
      (if w.state.outputAddress projected w.overlay slot ==
        w.state.outputAddress projected w.overlay (climb up slot) ++ path then
          readStored w.state projected slot w.overlay else w.state.readPublished projected slot up path w.overlay)
    rw [outputAddress, outputAddress, raw, visible]
  | count up path => exact congrArg (·.bind Data.lengthReading) (visible up (path.map .property))
  | atCount up path => exact congrArg (·.bind Data.lengthReading) (visible up path)
  | stored up path => exact raw (descend (climb up slot) path)
  | hostSource => exact host
  | context _ => rfl

theorem Work.publication_equations (F : Form) (w : Work)
    (unique : ((w.project F).map Place.slot).Nodup) :
    F.equations (w.publish (w.project F)) = F.equations w.state w.overlay := by
  have sameOrders : Form.selectedOrders (w.publish (w.project F)) {} (w.project F) =
      Form.selectedOrders w.state w.overlay (w.project F) := by
    funext slot
    unfold Form.selectedOrders
    cases found : (w.project F).find? (·.slot == slot) with
    | none => rfl
    | some p =>
      dsimp only
      have matched := List.find?_some found
      have same : p.slot = slot := beq_iff_eq.mp matched
      have available := List.mem_of_find?_eq_some found
      rw [← same, w.published_members_for_place F unique p available ((w.publication_shape F unique).2 p available)]
      have layout : (w.publish (w.project F)).layout {} p = w.state.layout w.overlay p := by
        unfold State.layout
        rw [w.published_cell_for_place F unique p available ((w.publication_shape F unique).2 p available)]
        cases w.state.selectedCell w.overlay p.slot p.lineage <;> rfl
      rw [layout]
  unfold Form.equations
  rw [(w.publication_shape F unique).1, sameOrders]
  rfl

theorem Work.publication_wasThere (F : Form) (w : Work)
    (unique : ((w.project F).map Place.slot).Nodup) (p : Place) (present : p ∈ w.project F) :
    (w.publish (w.project F)).wasThere p = true := by
  unfold State.wasThere
  rw [w.published_no_replacement F unique p present]
  apply Bool.and_eq_true_iff.mpr
  refine ⟨List.any_eq_true.mpr ⟨p.lifetime, ?_, BEq.rfl⟩, rfl⟩
  exact List.mem_filter.mpr ⟨List.mem_append_left _ (List.mem_map.mpr ⟨p, present, rfl⟩),
    (w.publication_shape F unique).2 p present⟩

private theorem Form.bind_membership (F : Form) (s : State) (members : Slot → List Nat)
    (known : ∀ array id, id ∈ members array → id ∈ s.members array)
    (path : Pattern) (slot : Slot) (prefixPath : Pattern) (member : s.hasMembership slot = true)
    (bound : Slot) (found : bound ∈ F.bind members slot prefixPath path) :
    s.hasMembership bound = true := by
  induction path generalizing slot prefixPath with
  | nil =>
    have eq : bound = slot := by simpa [Form.bind] using found
    exact eq ▸ member
  | cons edge rest ih =>
    rw [Form.bind.eq_def] at found
    obtain ⟨child, childMember, there⟩ := List.mem_flatMap.mp found
    apply ih child (prefixPath ++ [edge]) ?_ there
    cases edge with
    | name key =>
      simp only [List.mem_singleton] at childMember
      subst child
      exact member
    | position index =>
      cases hit : (members slot)[index]? with
      | none =>
        simp only [hit, List.mem_singleton] at childMember
        subst child
        exact member
      | some id =>
        simp only [hit, List.mem_singleton] at childMember
        subst child
        exact Bool.and_eq_true_iff.mpr ⟨List.contains_iff_mem.mpr
          (known slot id (List.mem_of_getElem? hit)), member⟩
    | item =>
      obtain ⟨⟨id, index⟩, fromZip, chosen⟩ := List.mem_filterMap.mp childMember
      dsimp only at chosen
      by_cases step : (F.itemStep prefixPath index == .item) = true
      · simp only [step, ite_true, Option.some.injEq] at chosen
        subst child
        have listed : id ∈ ((members slot).zipIdx.map Prod.fst) :=
          List.mem_map.mpr ⟨(id, index), fromZip, rfl⟩
        rw [List.zipIdx_map_fst] at listed
        exact Bool.and_eq_true_iff.mpr ⟨List.contains_iff_mem.mpr (known slot id listed), member⟩
      · simp [step] at chosen

private theorem Form.bindAuthored_membership (F : Form) (d : Declaration) (s : State)
    (members : Slot → List Nat) (known : ∀ array id, id ∈ members array → id ∈ s.members array)
    (path : Pattern) (slot : Slot) (trail : Pattern) (member : s.hasMembership slot = true)
    (bound : Slot) (found : bound ∈ F.bindAuthored d members slot trail path) :
    s.hasMembership bound = true := by
  induction path generalizing slot trail with
  | nil =>
    have eq : bound = slot := by simpa [Form.bindAuthored] using found
    exact eq ▸ member
  | cons edge rest ih =>
    rw [Form.bindAuthored.eq_def] at found
    obtain ⟨⟨child, edge'⟩, childMember, there⟩ := List.mem_flatMap.mp found
    apply ih child (trail ++ [edge']) ?_ there
    cases edge with
    | name key =>
      simp only [List.mem_singleton, Prod.mk.injEq] at childMember
      rw [childMember.1]
      exact member
    | position index =>
      cases hit : (members slot)[index]? with
      | none =>
        simp only [hit, Option.map_none, Option.getD_none, List.mem_singleton, Prod.mk.injEq] at childMember
        rw [childMember.1]
        exact member
      | some id =>
        simp only [hit, Option.map_some, Option.getD_some, List.mem_singleton, Prod.mk.injEq] at childMember
        rw [childMember.1]
        exact Bool.and_eq_true_iff.mpr ⟨List.contains_iff_mem.mpr
          (known slot id (List.mem_of_getElem? hit)), member⟩
    | item =>
      rcases List.mem_append.mp childMember with current | vacant
      · obtain ⟨⟨id, i⟩, fromZip, chosen⟩ := List.mem_filterMap.mp current
        dsimp only at chosen
        split at chosen
        · cases chosen
          have listed : id ∈ ((members slot).zipIdx.map Prod.fst) :=
            List.mem_map.mpr ⟨(id, i), fromZip, rfl⟩
          rw [List.zipIdx_map_fst] at listed
          exact Bool.and_eq_true_iff.mpr ⟨List.contains_iff_mem.mpr (known slot id listed), member⟩
        · contradiction
      · obtain ⟨i, _, equal⟩ := List.mem_map.mp vacant
        cases equal
        exact member

private theorem Form.bindingSlots_membership (F : Form) (d : Declaration) (s : State)
    (members : Slot → List Nat) (known : ∀ array id, id ∈ members array → id ∈ s.members array)
    (bound : Slot) (found : bound ∈ F.bindingSlots d members) :
    s.hasMembership bound = true := by
  unfold Form.bindingSlots at found
  split at found
  · exact F.bind_membership s members known d.pattern .root [] rfl _ found
  · exact F.bindAuthored_membership d s members known d.pattern .root [] rfl _ found

private theorem Form.equation_bound (F : Form) (members : Slot → List Nat) (e : Equation)
    (found : e ∈ (F.boundEquations members).toList) :
    ∃ d, e.key.slot ∈ F.bindingSlots d members := by
  simp only [Form.boundEquations, List.toList_toArray, List.mem_flatMap] at found
  obtain ⟨⟨declaration, index, slots⟩, declared, slot, inSlots, present⟩ := found
  obtain ⟨⟨d, id⟩, _, equal⟩ := List.mem_map.mp declared
  have declarationEq := congrArg Prod.fst equal
  have slotsEq := congrArg (Prod.snd ∘ Prod.snd) equal
  dsimp only [Function.comp_def] at declarationEq slotsEq
  have bound : slot ∈ F.bindingSlots declaration members :=
    declarationEq ▸ (slotsEq ▸ inSlots)
  rcases List.mem_append.mp present with ordinary | silent
  · rcases List.mem_append.mp ordinary with gate | formula
    · cases stored : declaration.active with
      | none => simp [stored] at gate
      | some body =>
        have same := List.mem_singleton.mp (by simpa only [stored, Option.map_some, Option.toList_some] using gate)
        subst e
        exact ⟨_, bound⟩
    · obtain ⟨⟨rule, id⟩, _, ok⟩ := List.mem_filterMap.mp formula
      cases kind : rule.kind <;> simp only [kind] at ok
      case derived =>
        split at ok
        · contradiction
        · cases ok; exact ⟨_, bound⟩
      all_goals contradiction
  · rw [Equation.silentAt_slot _ _ _ _ _ _ silent]
    exact ⟨_, bound⟩

theorem Work.equation_published_member (F : Form) (w : Work)
    (unique : ((w.project F).map Place.slot).Nodup) (e : Equation)
    (present : e ∈ (F.equations w.state w.overlay).toList) :
    (w.publicationStore (w.project F)).hasMembership e.key.slot = true := by
  let orders := Form.selectedOrders w.state w.overlay (w.project F)
  have bound : e ∈ (F.boundEquations orders).toList := by
    unfold Form.equations at present
    dsimp only at present
    split at present
    · exact present
    · rw [Array.toList_filter] at present
      exact (List.mem_filter.mp present).1
  obtain ⟨d, found⟩ := F.equation_bound orders e bound
  apply F.bindingSlots_membership d (w.publicationStore (w.project F)) orders ?_ _ found
  intro array id listed
  unfold orders Form.selectedOrders at listed
  cases p : (w.project F).find? (·.slot == array) with
  | none => simp [p] at listed
  | some atPlace =>
    have matched := List.find?_some p
    have slot : atPlace.slot = array := beq_iff_eq.mp matched
    rw [p] at listed
    dsimp only at listed
    rw [← slot, w.raw_members_for_place F unique atPlace (List.mem_of_find?_eq_some p)]
    split at listed
    · exact slot.symm ▸ listed
    · simp at listed

theorem Form.project_reactions (F : Form) (s : State) (overlay : SourceOverlay) (reactions : List Memo) :
    F.project {s with reactions} overlay = F.project s overlay := by
  let amended := { s with reactions }
  have extend : ∀ fuel slot pattern owners,
      F.expandWithin amended overlay (F.select s) fuel slot pattern owners =
        F.expandWithin s overlay (F.select s) fuel slot pattern owners := by
    intro fuel
    induction fuel with
    | zero => intros; rfl
    | succ fuel ih =>
      intro slot pattern owners
      unfold Form.expandWithin
      split
      · rfl
      · split
        · rfl
        · rename_i p _
          have children : F.childPlaces amended overlay p = F.childPlaces s overlay p := by
            have same : amended.layout overlay p = s.layout overlay p := rfl
            unfold Form.childPlaces
            split
            · rfl
            unfold Form.branchChildren
            rw [same]
            split <;> rfl
          rw [children]
          congr 1
          apply flatMap_congr_mem
          intro branch _
          exact ih branch.1 (pattern ++ [branch.2]) p.lineage
  change F.expandWithin amended overlay (F.select s) (F.depth + 1) .root [] [] = _
  exact extend _ _ _ _

theorem Form.equations_reactions (F : Form) (s : State) (overlay : SourceOverlay) (reactions : List Memo) :
    F.equations {s with reactions} overlay = F.equations s overlay := by
  unfold Form.equations
  rw [F.project_reactions]
  rfl

end AutomatonModel.Engine
