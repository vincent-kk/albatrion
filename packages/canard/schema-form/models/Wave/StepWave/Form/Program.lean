import Wave.StepWave.Form.Structure.Snapshot
import Wave.StepWave.Form.Output
import Wave.StepWave.Form.Input.Frozen
import Wave.StepWave.Form.Input.Assembly
import Wave.Schema.Graph.Evaluation
import Wave.StepWave.Form.Structure.Layout
import Wave.StepWave.Form.Binding.Route
import Wave.StepWave.Form.Input.Origin
import Wave.StepWave.Form.Input.Interior
import Wave.Schema.Declarations.Effective
import Wave.Schema.Lifecycle.Entry

namespace Wave.StepWave.Form

open Wave.Algebra Wave.Algebra.Value.Path Wave.Schema Wave.Schema.Controls Wave.Recurrence
open Wave.StepWave.Tree Wave.StepWave.Tree.Protection
open Wave.StepWave.Integrated (Channel Plan active seenF seenH)
open Wave.StepWave.Activity.Extras.Nested (Data prune attach Names)
open Wave.StepWave.Form.Schema (atSite namesAt depthOf pathsOf)

-- The address codec and the order of sources are form parameters.
-- The lifecycle supplies effective fallbacks, including inherited values.
structure Program (N D I J : Type) (C : Channel N) where
  graph : Schema N D
  output : Option (Output.Policy D) := none
  fuel : Nat
  key : Addr → String
  addr : String → Addr
  order : Layout D → List Addr := pathsOf
  base : Addr → Interpretation N
  fallback : Layout D → Addr → Raw N
  formula : D → Option I
  handler : D → Option J
  expr : String → I → Formula C.Input
  body : String → J → Option C.Input → Inject.RootValue C.Input → Inject.Entries N
  permits : Layout D → String → String → Bool
  destination : Layout D → String → String → Destination N D := fun _ _ j => .field j
  protect : Layout D → String → Value N → Bool

namespace Supply
variable {N D I J : Type} {C : Channel N} (x : Layout D) (a : Program N D I J C)

-- A parent can declare a child whose active guard currently fails.
-- Reserve those originals on incoming values. Never reconstruct
-- ownership from live sites after a transition.
-- Stop at the nearest selected ancestor. From there use only static
-- declarations along the supplied path, without choosing a branch.
def sources (p : Addr) : List D :=
  match atSite x p with
  | some ds => ds
  | none =>
    if h : p = [] then []
    else a.graph.fixedTargets (sources p.dropLast) (p.getLast h)
termination_by p.length
decreasing_by
  cases p <;> simp_all [List.length_dropLast]

theorem selected (p : Addr) (ds : List D) (live : atSite x p = some ds) :
    sources x a p = ds := by
  rw [sources,live]

theorem dormant (p : Addr) (k : Step) (off : atSite x (p ++ [k]) = none) :
    sources x a (p ++ [k]) = a.graph.fixedTargets (sources x a p) k := by
  rw [sources,off]
  simp

#print axioms selected
#print axioms dormant

def reserved : Wave.StepWave.Activity.Extras.Nested.Names where
  keys p :=
    let extra := a.graph.names (sources x a p)
    let live := namesAt x p
    Object.ofRead (fun k => if live.has k || extra.contains k then some () else none) (by
      obtain ⟨ks,bound⟩ := live.finite
      refine ⟨ks ++ extra,fun k outside => ?_⟩
      simp only [List.mem_append,not_or] at outside
      simp [bound k outside.1,outside.2])
  slot p i := (namesAt x).slot p i ||
    !(a.graph.targets (sources x a p) (.index i)).isEmpty

end Supply

namespace Program
variable {N D I J : Type} {C : Channel N} (a : Program N D I J C)

abbrev allows := a.graph.allows

def rule (x : Layout D) (p : Addr) :=
  Wave.Schema.Declarations.joint (a.base p) a.allows ((atSite x p).getD [])

-- The public read belongs to the current layout. On first entry the
-- fixed declarations supply options without a preliminary guard pass.
def sitesFor (x : Layout D) (p : Addr) :=
  match x with
  | none => a.graph.initialSites p
  | some _ => (atSite x p).getD []

def publicRoot (x : Layout D) (r : Raw N) : Raw N :=
  match a.output with
  | none => r
  | some policy => r.bind (Output.project policy (a.sitesFor x) [])

-- Conditions and calculations read paths in the same public tree.
-- Field presence still controls the owners of formulas and handlers.
def published (x : Layout D) (raw : Fields N) (p : Addr) : Raw N :=
  (read? (a.publicRoot x (raw.read (a.key []))) p).join

def sampled (x : Layout D) (r : Raw N) :=
  if a.output.isNone then a.graph else a.graph.sampling (a.publicRoot x r)

def layout (x : Layout D) (r : Raw N) :=
  if a.output.isNone then a.graph.table r a.fuel
  else a.graph.tableBoth r (a.publicRoot x r) a.fuel

theorem layout_eq (x : Layout D) (r : Raw N) :
    a.layout x r = (a.sampled x r).table r a.fuel := by
  unfold layout sampled
  split
  · rfl
  · exact Schema.table_eq _ _ _ _

#print axioms layout_eq

-- A continuing owner may change representation. Filter by flag first,
-- so ordinary declarations require no address lookup.
def opened (before now : Layout D) : List Addr :=
  (before.getD []).filterMap fun (p,ds) =>
    if a.graph.terminal ds then
      if (atSite before p).any a.graph.terminal &&
          (atSite now p).any (fun ns => !a.graph.terminal ns) then some p else none
    else none

theorem no_opening (x : Layout D) : a.opened x x = [] := by
  apply List.eq_nil_iff_forall_not_mem.mpr
  intro p hit
  obtain ⟨⟨q,ds⟩,_,h⟩ := List.mem_filterMap.mp hit
  cases e : atSite x q <;> simp [e] at h

-- Descendants that become fields receive the same original for entry
-- protection as for storage. Preserve the pre-default input elsewhere.
def entrySource (before : Layout D) (xs : Data N) (now : Layout D) (v : Raw N) :=
  (a.opened before now).foldl (fun root p =>
    let raw := (read? v p).join
    let original := Activity.Extras.Nested.attach (namesAt before) xs p raw
    if original.isNone then root else write root p (Value.Protection.fill original (Partition.strip (namesAt now) p raw))) v

theorem unchanged_source (before now : Layout D) (xs : Data N) (v : Raw N)
    (same : a.opened before now = []) : a.entrySource before xs now v = v := by
  simp [entrySource,same]

#print axioms unchanged_source

-- Both key kinds use the same owner selection when a terminal opens.
open Activity.Extras.Nested (allowed)

-- A single routing test for both kinds of child. An independent
-- dormant original can never be the reason to publish a new supply.
theorem allocation (x : Layout D) (old : Addr → Bool) (p : Addr) (j : Step) :
    allowed (Origin.fromOrigin (namesAt x) (Supply.reserved x a) old) p j =
      (allowed (namesAt x) p j || (allowed (Supply.reserved x a) p j && !old (p ++ [j]))) := by
  cases j with
  | index => rfl
  | key k =>
    have eq (o : Object String Unit) : o.has k = (o.read k).isSome := by
      cases h : o.has k <;> simp [Object.read,h]
    rw [allowed,eq]
    simp only [Origin.fromOrigin,Object.read_overlay]
    cases h : old (p ++ [.key k]) <;> cases e : (namesAt x p).has k <;>
      by_cases g : k ∈ a.graph.names (Supply.sources x a p) <;>
        simp [allowed,Supply.reserved,Object.read,Object.ofRead,h,e,g]

#print axioms allocation

def frame (x : Layout D) : Plan N (Layout D) I J C where
  keys := (pathsOf x).map a.key
  initialRule k := a.base (a.addr k)
  resolve get := a.layout x (get (a.key []))
  publish y raw k _ := a.published y raw (a.addr k)
  rule y k := a.rule y (a.addr k)
  live y k := (atSite y (a.addr k)).isSome
  fallback y k := a.fallback y (a.addr k)
  formula y k := Wave.Schema.Graph.Evaluation.pick a.formula (atSite y) (a.addr k)
  handler y k := Wave.Schema.Graph.Evaluation.pick a.handler (atSite y) (a.addr k)
  expr := a.expr
  body := a.body

def model : Model N (Layout D) I J C where
  frame := a.frame
  sources x := (a.order x).map a.key
  addr _ := a.addr
  view x raw := Wave.Schema.Graph.Reading.compose (a.rule x)
    (fun p => (atSite x p).isSome) [] raw (depthOf x)
  permits := a.permits
  locate x k j v := match a.destination x k j with
    | .field name => some name
    | .path frozen names => (Route.bindPath frozen a.allows frozen.roots v names).map a.key
  protect := a.protect

def attached (xs : Data N) := Combined.attach a.model namesAt depthOf xs

theorem field (root : Raw N) (ps : List Addr) (done : a.graph.visit root a.fuel [[]] = some ps)
    (roundtrip : ∀ p, a.addr (a.key p) = p) (p : Addr) :
    let x := a.graph.table root a.fuel
    (active (a.frame x) x (a.key p) = true ↔ p ∈ ps) ∧
      (a.frame x).formula x (a.key p) =
        Wave.Schema.Graph.Evaluation.pick a.formula (a.graph.shape root) p ∧
      (a.frame x).handler x (a.key p) =
        Wave.Schema.Graph.Evaluation.pick a.handler (a.graph.shape root) p := by
  intro x
  have table : atSite x = a.graph.shape root :=
    funext (a.graph.exact_table root a.fuel (by simp [Schema.table,done]))
  have paths : pathsOf x = ps := a.graph.listed _ _ _ done
  simp only [active,frame,paths,roundtrip,table,Bool.and_eq_true,decide_eq_true_eq,
    ← a.graph.exact_paths root a.fuel ps done, and_true]
  exact and_iff_right_of_imp fun h => List.mem_map_of_mem h

theorem from_root (xs : Data N) (x : Layout D) (r : Raw N)
    (on : active (a.frame x) x (a.key []) = true) (root : a.addr (a.key []) = []) :
    resolve (a.attached xs) x r =
      a.layout x ((a.attached xs).view x r) := by
  let m := a.attached xs
  change a.layout x (Wave.StepWave.Integrated.read (evaluator m x) x (snapshot m x r)
    (a.key [])) = _
  rw [at_field _ _ _ _ on, show m.addr x (a.key []) = [] from root]
  rfl

-- A readable grant precedes the proposal. Without a grant, a newly
-- selected parent still has the value written by this wave. Neither
-- reading includes extras.
def selected (before now : Layout D) (old proposal : Raw N) (p : Addr) :=
  if (atSite before p).isSome then (read? proposal p).join
  else
    let rule := a.rule now p
    let grant := Lifecycle.start rule true (a.fallback now p) (read? old p).join
    Lifecycle.usable rule grant <|> (read? proposal p).join

theorem ungranted (before now : Layout D) (old proposal : Raw N) (p : Addr)
    (fresh : atSite before p = none)
    (miss : Field.read (a.rule now p) (read? old p).join = none)
    (absent : Field.read (a.rule now p) (a.fallback now p) = none) :
    a.selected before now old proposal p = (read? proposal p).join := by
  simp [selected,fresh,Lifecycle.start,Lifecycle.usable,miss,absent]

#print axioms ungranted

-- A temporary layout may list a child before its parent is interpreted.
-- Admit defaults through the same object and position boundaries as input.
def reaches (before now : Layout D) (old proposal : Raw N) (p : Addr) : Addr → Bool
  | [] => true
  | k :: rest =>
    let v := a.selected before now old proposal p
    let openHere := match k with
      | .key _ => match v with
        | some (.object _) => (a.rule now p).allows .object
        | _ => Lifecycle.vacantObject (a.rule now p) v
      | .index i => (a.rule now p).allows .array && decide (i < (positions v).length)
    openHere && reaches before now old proposal (p ++ [k]) rest

-- Reconstruct the current raw payload through the former field paths.
-- No public projection, coercion or child omission runs on that payload.
-- Only descendants enter: the owner itself has not reappeared.
def reassign (before now : Layout D) (survives : Addr → Bool) (input : Raw N × Data N)
    (data : Raw N × Data N) (p : Addr) : Raw N × Data N :=
  -- A change in representation cannot replace a readable ancestor.
  -- Test the route against the already selected owners.
  if !a.reaches now now data.1 data.1 [] p then data else
  let raw := (read? input.1 p).join
  let origin := Activity.Extras.Nested.view
    (Origin.fromOrigin (namesAt before) (Supply.reserved before a) survives) input.2 p raw (depthOf before)
  let closing := (atSite now p).any a.graph.terminal
  let own := fun (q : Addr) => if q.length == p.length then none else a.fallback now q
  let prior := (read? data.1 p).join
  let live := namesAt now
  let reserved := Supply.reserved now a
  let names := if closing then reserved else Origin.fromOrigin live reserved survives
  let privatePart := if closing then
      let keys := (a.output.map Output.Policy.keys).getD
        ((before.getD []).flatMap fun (_,ds) => a.graph.names ds)
      Frozen.hidden (namesAt before) survives keys (depthOf before) p prior
    -- An opening inherits along the original field paths, before
    -- defaults can rebuild a container. Opaque edges keep their owner.
    else Value.Protection.mix (Partition.inside live p) origin prior
  let value := if closing then origin else
    let source := Value.Protection.fill origin (Partition.strip live p prior)
    Supply.assemble now (a.rule now) own (depthOf now) p none source
  -- Only an actual payload or a materialized default can create a path.
  if value.isNone then data else
  let split := Partition.replace names p data.1 data.2 value
  let stored := (read? split.1 p).join
  let kept := Value.Protection.fill stored privatePart
  let root := write split.1 p kept
  -- A dormant owner receiving a new original also receives its extras.
  -- A surviving private owner retains its independent payload.
  let atOwner := fun q => if (atSite before q).isSome || (atSite now q).isSome ||
      (!closing && Partition.inside names [] q)
    then split.2 else data.2
  -- The transfer can remove an entire owner, including a row's extras.
  (root,Partition.owned root ⟨fun q => atOwner q q,fun q => (atOwner q).slot q⟩)

def rehome (before now : Layout D) (origin : Addr → Bool) (input data : Raw N × Data N) :=
  (a.opened before now ++ a.opened now before).foldl (a.reassign before now origin input) data

theorem unchanged_owners (before now : Layout D) (origin : Addr → Bool) (input data : Raw N × Data N)
    (same : a.opened before now = []) (back : a.opened now before = []) :
    a.rehome before now origin input data = data := by
  simp [rehome,same,back]

theorem same_owners (x : Layout D) (origin : Addr → Bool) (input data : Raw N × Data N) :
    a.rehome x x origin input data = data :=
  a.unchanged_owners x x origin input data (a.no_opening x) (a.no_opening x)

#print axioms no_opening
#print axioms unchanged_owners
#print axioms same_owners

-- Restrict only entry defaults. Resolution, callbacks, stored originals
-- and explicit writes still use the same model and snapshot.
def entryModel (before : Layout D) (old proposal : Raw N) (xs : Data N) :=
  { a.attached xs with frame := fun x => { a.frame x with
      fallback := fun y k =>
        let p := a.addr k
        (a.fallback y p).filter fun _ => a.reaches before y old proposal [] p } }

theorem entry_resolve (x : Layout D) (old proposal : Raw N) (xs : Data N) :
    resolve (a.entryModel x old proposal xs) x proposal =
      resolve (a.attached xs) x proposal := rfl

#print axioms entry_resolve

variable [DecidableEq C.Input] [DecidableEq I] [DecidableEq J]
    (t : Full N (Layout D) I J C)

def requests :=
  let m := a.attached t.2
  formulas m t.1.1 ++ injections m t.1.1

def distribute (ws : List (Change N)) :=
  ws.foldl (Partition.put (Supply.reserved t.1.1.shape a)) (t.1.1.root,t.2)

-- Query the held masks only where there is an old parent payload.
-- The enclosing field supplies the kind and extent, never the extras.
-- Only proper prefixes can supply an extra. Walk its route once,
-- looking up the same interior masks used by the field claims.
def heldAbove (p : Addr) : Addr → Bool
  | [] => false
  | k :: q =>
    let owner := a.key p
    (t.1.1.held owner && t.1.2 owner k q) || heldAbove (p ++ [k]) q

omit [DecidableEq C.Input] [DecidableEq I] [DecidableEq J] in
theorem ancestors (p q : Addr) :
    a.heldAbove t p q = true ↔ ∃ r k tail, q = r ++ k :: tail ∧
      t.1.1.held (a.key (p ++ r)) = true ∧ t.1.2 (a.key (p ++ r)) k tail = true := by
  induction q generalizing p with
  | nil => simp [heldAbove]
  | cons k q ih =>
    simp only [heldAbove,Bool.or_eq_true,Bool.and_eq_true,ih]
    constructor
    · rintro (here | ⟨r,j,s,eq,h⟩)
      · exact ⟨[],k,q,rfl,by simpa using here⟩
      · exact ⟨k :: r,j,s,by simp [eq],by simpa using h⟩
    · rintro ⟨r,j,s,eq,h⟩
      cases r with
      | nil =>
        simp only [List.nil_append,List.cons.injEq] at eq
        obtain ⟨rfl,rfl⟩ := eq
        exact Or.inl (by simpa using h)
      | cons u r =>
        simp only [List.cons_append,List.cons.injEq] at eq
        obtain ⟨rfl,rfl⟩ := eq
        exact Or.inr ⟨r,j,s,rfl,by simpa using h⟩

def protectedExtras (tree : Raw N) (incoming : Data N) : Data N :=
  let keep := fun (p : Addr) => Value.Protection.mix (N := N) (fun q => a.heldAbove t [] (p ++ q))
  { keys := fun p => match (read? tree p).join with
      | some (.object _) => Value.fields (Value.Protection.mix
          (fun q => q.isEmpty || a.heldAbove t [] (p ++ q))
          (some (.object (t.2 p))) (some (.object (incoming p))))
      | _ => Object.empty
    slot := fun p i =>
      if i < (positions (read? tree p).join).length then
        keep (p ++ [.index i]) (t.2.slot p i) (incoming.slot p i)
      else none }

-- An existing interior mark may belong to a terminal without a held
-- root. Read exactly that mark, even through unprotected containers.
def claimAt (p : Addr) : Addr → Bool
  | [] => t.1.1.held (a.key p) && (Schema.atSite t.1.1.shape p).isSome
  | j :: q =>
      ((Schema.atSite t.1.1.shape p).isSome && t.1.2 (a.key p) j q) ||
        claimAt (p ++ [j]) q

def originAt (y : Layout D)
    (source tree remaining : Raw N) (entry : Addr → Raw N) (p : Addr) :=
  Origin.select (a.rule y p) (read? source p).join (read? tree p).join (entry p)
    (claimAt a t [] p) (Frozen.present remaining p)
local instance : DecidableEq Step := Schema.eqStep

def moveMarks (closing : List Addr) (next : Interior) : Interior :=
  fun k j q => next k j q ||
    (closing.contains (a.addr k) && claimAt a t [] (a.addr k ++ j :: q))

omit [DecidableEq C.Input] [DecidableEq I] [DecidableEq J] in
theorem intact (d : Interior) : a.moveMarks t [] d = d := by
  funext k j q
  simp [moveMarks]

-- Restrict the traversal to opaque payloads with interior claims.
-- Enclose them with their ancestors, never unrelated branches.
def interiors (proposal : Origin.SupplyPair N) : Origin.SupplyPair N :=
  let s := t.1.1
  let names := namesAt s.shape
  let keys := (a.output.map Output.Policy.keys).getD (Supply.keyNames s.shape)
  let locked := claimAt a t []
  let parts := (s.shape.getD []).filterMap fun (p,ds) =>
    if !a.graph.terminal ds then none else
    let v := attach names t.2 p (read? s.root p).join
    if v.any (Origin.marked keys (fun q => !q.isEmpty && locked (p ++ q))) then
      some p
    else none
  if parts.isEmpty then proposal else
  Origin.Batch.protect names parts keys locked s.root t.2 proposal.1 proposal.2

-- The field and extra proposal alone cannot identify an effective deletion.
def tracked (ws : List (Change N)) :=
  ws.foldl (Origin.put (Supply.reserved t.1.1.shape a)) ((t.1.1.root,t.2),t.1.1.root)

omit [DecidableEq C.Input] [DecidableEq I] [DecidableEq J] in
theorem components (ws : List (Change N)) :
    a.tracked t ws = (a.distribute t ws,
      ws.foldl (Origin.project (Supply.reserved t.1.1.shape a)) t.1.1.root) :=
  Origin.projection _ _ _ _

def proposal (ws : List (Change N)) (tree : Raw N) (xs : Data N) :=
  if ws.isEmpty then (tree,t.2) else a.interiors t (tree,a.protectedExtras t tree xs)

def stage (ws : List (Change N)) :=
  let m := a.attached t.2
  let parts := a.tracked t ws
  let tree := Combined.combine m t.1 (m.frame t.1.1.shape).keys parts.1.1
  (a.proposal t ws tree parts.1.2,parts.2)

-- A readable original already has owners. A container selected in
-- its absence comes from a default and needs the same split as a fresh
-- replacement. The bounded entry list supplies the affected paths.
def defaultBase (x : Layout D) (source : Raw N) (grants : List (Change N))
    (base : Raw N × Data N) : Raw N × Data N :=
  grants.foldl (fun data w => match w.2 with
    | some (.object _) | some (.array _) =>
      if (Field.read (a.rule x w.1) (read? source w.1).join).isSome then data
      else Partition.replace (Supply.reserved x a) w.1 data.1 data.2 w.2
    | _ => data) base

omit [DecidableEq C.Input] [DecidableEq I] [DecidableEq J] in
theorem preservedBase (x : Layout D) (source : Raw N) (gs : List (Change N))
    (base : Raw N × Data N)
    (readable : ∀ w ∈ gs, (Field.read (a.rule x w.1) (read? source w.1).join).isSome) :
    a.defaultBase x source gs base = base := by
  induction gs with
  | nil => rfl
  | cons w rest ih =>
    have keep := readable w (by simp)
    have tail := ih (fun u h => readable u (List.mem_cons_of_mem _ h))
    unfold defaultBase at *
    rw [List.foldl_cons]
    cases h : w.2 with
    | none => exact tail
    | some v => cases v <;> simp [keep,tail]

#print axioms preservedBase

-- Entry grants are based on the old originals. Include the old extras
-- in the entry preview, before any calculated children are filled in.
-- Installation follows grant, just as in Tree.complete. Protection
-- only decides which claims survive into subsequent waves.
def arrivals (issued : String → Bool) (current : State N (Layout D) I J C) (d : Interior)
    (tree : Raw N) (xs : Data N) : Interior × Data N :=
  let s := t.1.1
  let m := a.attached t.2
  let incoming := captureFrom m s.root {current with held := issued}
  let marks := fun k => if current.held k && issued k then incoming.2 k else d k
  (marks,a.protectedExtras (incoming,t.2) tree xs)

omit [DecidableEq C.Input] [DecidableEq I] [DecidableEq J] in
theorem installation (issued : String → Bool) (current : State N (Layout D) I J C)
    (d : Interior) (tree : Raw N) (xs : Data N) (held : String → Bool) :
    (a.arrivals t issued {current with held} d tree xs).2 =
      (a.arrivals t issued current d tree xs).2 := rfl

#print axioms installation


-- At a closing owner the old payload moves intact, including its
-- protected components. A disappearing field elsewhere is frozen.
def retainedPath (closing : List Addr) (old now : Activity.Extras.Nested.Names) (p : Addr) : Addr → Bool
  | [] => true
  | k :: q => if closing.contains p then true else if Activity.Extras.Nested.allowed old p k then
      Activity.Extras.Nested.allowed now p k && retainedPath closing old now (p ++ [k]) q
    else !Activity.Extras.Nested.allowed now p k

def retainedMarks (closing : List Addr) (old now : Activity.Extras.Nested.Names) (d : Interior) : Interior :=
  fun k j q => d k j q && retainedPath closing old now (a.addr k) (j :: q)

omit [DecidableEq C.Input] [DecidableEq I] [DecidableEq J] in
theorem sameClaims (names : Activity.Extras.Nested.Names) (d : Interior) :
    a.retainedMarks [] names names d = d := by
  have keep (p q : Addr) : retainedPath [] names names p q = true := by
    induction q generalizing p with
    | nil => rfl
    | cons j q ih => cases h : Activity.Extras.Nested.allowed names p j <;> simp [retainedPath,h,ih]
  funext k j q
  simp [retainedMarks,keep]

omit [DecidableEq C.Input] [DecidableEq I] [DecidableEq J] in
theorem collision (closing : List Addr) (old now : Activity.Extras.Nested.Names) (d : Interior)
    (k : String) (j : Step) (q : Addr)
    (ordinary : a.addr k ∉ closing)
    (off : Activity.Extras.Nested.allowed old (a.addr k) j = false)
    (on : Activity.Extras.Nested.allowed now (a.addr k) j = true) :
    a.retainedMarks closing old now d k j q = false := by
  simp [retainedMarks,retainedPath,ordinary,off,on]

omit [DecidableEq C.Input] [DecidableEq I] [DecidableEq J] in
theorem released (closing : List Addr) (old now : Activity.Extras.Nested.Names) (d : Interior)
    (k : String) (j : Step) (q : Addr)
    (ordinary : a.addr k ∉ closing)
    (on : Activity.Extras.Nested.allowed old (a.addr k) j = true)
    (off : Activity.Extras.Nested.allowed now (a.addr k) j = false) :
    a.retainedMarks closing old now d k j q = false := by
  simp [retainedMarks,retainedPath,ordinary,on,off]

omit [DecidableEq C.Input] [DecidableEq I] [DecidableEq J] in
theorem transferredMark (closing : List Addr) (old now : Activity.Extras.Nested.Names)
    (d : Interior) (k : String) (j : Step) (q : Addr) (moves : a.addr k ∈ closing) :
    a.retainedMarks closing old now d k j q = d k j q := by
  simp [retainedMarks,retainedPath,moves]

#print axioms transferredMark
#print axioms released
#print axioms sameClaims
#print axioms collision

-- A wave can open a terminal in the same step as it supplies a child.
-- Read the owner's original before the proposal, then install the child's
-- grants in the proposed payload before transferring ownership.
def openingPayloads (before now : Layout D) (source : Raw N) (xs : Data N) :=
  (a.opened before now).foldl (fun extras p =>
    (Partition.replace (Supply.reserved now a) p source extras (read? source p).join).2) xs

def installed (before now : Layout D) (tree : Raw N) (xs : Data N)
    (grants : List (Change N)) :=
  (a.opened before now).foldl (fun data p =>
    let payload := Activity.Extras.Nested.attach (namesAt before) xs p (read? tree p).join
    let filled := grants.foldl Tree.Protection.supply (write tree p payload)
    Partition.replace (namesAt before) p data.1 data.2 (read? filled p).join) (tree,xs)

-- Evaluate structure against the proposal and keep the observations
-- that triggered it. Entry claims are drawn from the prior frame.
def advance (remaining : Raw N) (tree : Raw N) (xs : Data N) : Full N (Layout D) I J C :=
  let s := t.1.1
  let old := a.attached t.2
  let y := resolve (a.attached xs) s.shape tree
  let source := a.entrySource s.shape t.2 y s.root
  let entrant := {s with root := source}
  let m := a.entryModel s.shape source tree (a.openingPayloads s.shape y source xs)
  let f := evaluator old s.shape
  let c := context old s
  let marks := a.retainedMarks (a.opened y s.shape) (namesAt s.shape) (namesAt y) t.1.2
  let next := finishAt m entrant marks tree y (Partition.strip (Supply.reserved y a))
  let result := {next.1 with lastF := seenF f c, lastH := seenH f c}
  let grants := enter m entrant result.shape
  let base := a.defaultBase result.shape source grants (s.root,t.2)
  let data := if grants.isEmpty then (next.2,xs)
    else a.arrivals ((entrant,t.1.2),a.openingPayloads s.shape y source base.2)
      (fun k => (grant m entrant result.shape k).isSome)
      {result with root := applyAll tree grants} next.2 result.root xs
  let choice := originAt a t y source tree remaining (fun p => grant m entrant y (a.key p))
  let selected := fun p => (choice p).1
  let stored := Frozen.restore (namesAt s.shape) (namesAt result.shape) selected
    (max (depthOf s.shape) (depthOf result.shape)) [] base.1 result.root
  let inherited := Frozen.inherits (namesAt s.shape) (namesAt result.shape) selected base.1 []
  let survives := fun q => Frozen.present s.root q && (inherited q || (choice q).2)
  let payload := Frozen.owners s.shape result.shape inherited base.2 data.2
  -- A partial entry view limits protection, not the transferred original.
  let installed := a.installed s.shape y tree xs grants
  let out := a.rehome s.shape result.shape survives installed (stored,payload)
  let closing := a.opened result.shape s.shape
  (({result with root := out.1},moveMarks a t closing data.1),prune (namesAt result.shape) out.2)

def commit (ws : List (Change N)) :=
  let parts := a.stage t ws
  a.advance t parts.2 parts.1.1 parts.1.2

def wave := a.commit t (a.requests t)
def proposed := (a.stage t (a.requests t)).1.1
def preview := a.attached (a.stage t (a.requests t)).1.2

theorem apart :
    prune (namesAt (a.wave t).1.1.shape) (a.wave t).2 = (a.wave t).2 := by
  simp only [wave,commit,advance,Activity.Extras.Nested.prune_twice]

theorem aligned_after : aligned a.model (a.wave t).1.1 := by
  intro k off
  let tree := a.proposed t
  let xs := (a.stage t (a.requests t)).1.2
  let y := resolve (a.attached xs) t.1.1.shape tree
  let r := a.entrySource t.1.1.shape t.2 y t.1.1.root
  let m := a.entryModel t.1.1.shape r tree (a.openingPayloads t.1.1.shape y r xs)
  change active (m.frame y) y k = false at off
  change carry m {t.1.1 with root := r} y k = false
  simp [carry,grant,off]

omit [DecidableEq C.Input] [DecidableEq I] [DecidableEq J] in
theorem empty : a.commit t [] = a.advance t t.1.1.root t.1.1.root t.2 := by
  simp only [commit,stage,tracked,List.foldl_nil,Combined.quiet,
    proposal,List.isEmpty,ite_true]

theorem observations (clean : prune (namesAt t.1.1.shape) t.2 = t.2)
    (ok : aligned a.model t.1.1) :
    let m := a.attached t.2
    let s := t.1.1
    a.wave t = t ↔ resolve m s.shape s.root = s.shape ∧
      seenF (evaluator m s.shape) (context m s) = s.lastF ∧
      seenH (evaluator m s.shape) (context m s) = s.lastH := by
  intro m s
  have quiet (f : seenF (evaluator m s.shape) (context m s) = s.lastF)
      (h : seenH (evaluator m s.shape) (context m s) = s.lastH) :
      a.wave t = a.advance t s.root s.root t.2 := by
    obtain ⟨fs,hs⟩ := silent m s f h
    change formulas (a.attached t.2) t.1.1 = [] at fs
    change injections (a.attached t.2) t.1.1 = [] at hs
    simp only [wave,requests,fs,hs,List.nil_append,empty]
    rfl
  constructor
  · intro eq
    have f := congrArg (fun u => u.1.1.lastF) eq
    have h := congrArg (fun u => u.1.1.lastH) eq
    simp only [wave,commit,advance] at f h
    rw [quiet f h] at eq
    exact ⟨congrArg (fun u => u.1.1.shape) eq,f,h⟩
  · rintro ⟨y,f,h⟩
    rw [quiet f h]
    unfold m at y f h
    unfold s at y f h ⊢
    have holds := unchanged (a.entryModel t.1.1.shape t.1.1.root t.1.1.root t.2) t.1.1 ok
    simp only [advance,finishAt,completeAt,y,openingPayloads,no_opening,unchanged_source _ _ _ _ _ (a.no_opening _),no_entry,defaultBase,sameClaims,same_marks,holds,f,h,
      List.isEmpty,ite_true,List.map_nil,List.foldl_nil,Frozen.quiet,Frozen.sameOwners,same_owners,intact,clean]
    <;> rfl

-- Do not publish an empty layout on structural exhaustion.
def checked :=
  let u := a.wave t
  if u.1.1.shape.isSome then some u else none

theorem checked_proposal :
    a.checked t = if (resolve (a.preview t) t.1.1.shape (a.proposed t)).isSome then
      some (a.wave t) else none := by
  simp only [checked,wave,commit,advance,finishAt,completeAt,preview,proposed]
  <;> rfl

theorem structure_step (on : active (a.frame t.1.1.shape) t.1.1.shape (a.key []) = true)
    (root : a.addr (a.key []) = []) :
    let read := (a.preview t).view t.1.1.shape (a.proposed t)
    (a.wave t).1.1.shape = a.layout t.1.1.shape read ∧
    (a.checked t = none ↔ (a.sampled t.1.1.shape read).visit read a.fuel [[]] = none) := by
  intro read
  have eq := a.from_root (a.stage t (a.requests t)).1.2 _ (a.proposed t) on root
  change resolve (a.preview t) t.1.1.shape (a.proposed t) = a.layout t.1.1.shape read at eq
  constructor
  · simp only [wave,commit,advance,finishAt,completeAt]
    simp only [preview,proposed] at eq
    exact eq
  rw [checked_proposal,eq]
  rw [layout_eq]
  unfold Schema.table
  cases (a.sampled t.1.1.shape read).visit read a.fuel [[]] <;> simp

theorem previous (k : String) (out : k ∉ (a.frame t.1.1.shape).keys) :
    (a.wave t).1.1.lastF k = none ∧ (a.wave t).1.1.lastH k = none :=
  Integrated.outside (evaluator (a.attached t.2) t.1.1.shape) (context (a.attached t.2) t.1.1) k out

variable [DecidableEq D]

def stable (prior : List String) :=
  let s := t.1.1
  let m := a.attached t.2
  let f := evaluator m s.shape
  let c := context m s
  let same := (f.keys ++ prior).all fun k =>
    decide (seenF f c k = s.lastF k ∧ seenH f c k = s.lastH k)
  same && decide (resolve m s.shape s.root = s.shape)

theorem verified (prior : List String)
    (past : ∀ k, k ∉ prior → t.1.1.lastF k = none ∧ t.1.1.lastH k = none)
    (ok : aligned a.model t.1.1) (apart : prune (namesAt t.1.1.shape) t.2 = t.2)
    (valid : t.1.1.shape.isSome = true) :
    a.stable t prior = true ↔ a.checked t = some t := by
  have eq : a.stable t prior = true ↔ a.wave t = t := by
    rw [stable,Bool.and_comm]
    exact (Tree.compare_observations (a.attached t.2) t.1.1 prior past _ decide_eq_true_iff).trans
        (a.observations t apart ok).symm
  rw [eq,checked]
  change a.wave t = t ↔ (if (a.wave t).1.1.shape.isSome then some (a.wave t) else none) = some t
  constructor
  · intro same; rw [same,valid];rfl
  · split
    · exact Option.some.inj
    · intro; contradiction

#print axioms field
#print axioms from_root
#print axioms components
#print axioms ancestors
#print axioms aligned_after
#print axioms apart
#print axioms empty
#print axioms observations
#print axioms checked_proposal
#print axioms structure_step
#print axioms previous
#print axioms verified

end Program
end Wave.StepWave.Form
