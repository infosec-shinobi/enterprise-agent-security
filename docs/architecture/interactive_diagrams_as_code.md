# Interactive architecture diagrams as code

## 1. Purpose

Define a reusable, data-driven architecture topology visualization for the React + TypeScript application. The visualization must integrate with the existing application rather than become a standalone demo.

**The topology model is the source of truth.** Replacing a topology dataset must produce a different architecture diagram without changes to the renderer.

This document is an implementation specification, not a record of an already implemented feature. **Must** denotes a requirement; **should** denotes a recommendation that may be adapted to established project conventions.

## 2. Scope and constraints

### In scope

- Logical boundaries, resource nodes, directed connections, and named flows.
- Node inspection, flow highlighting, step-by-step navigation, and packet animation.
- Responsive layout, keyboard interaction, and reduced-motion support.
- Strongly typed topology data, validation, and interaction tests.

### Out of scope

- A visual topology editor, drag-and-drop authoring, or automatic graph layout.
- Live infrastructure discovery, backend persistence, or real-time telemetry.
- Replacing existing static documentation diagrams.
- A static SVG asset, image, canvas renderer, or architecture-specific JSX diagram.

Use native SVG and React for precise control over routing, layers, highlighting, and interaction. Do not introduce D3, Mermaid, React Flow, Cytoscape, or another diagramming dependency unless the project already uses it or a compelling technical requirement is documented.

## 3. Integration prerequisites

Before implementation, inspect the application and identify:

1. The target page or route and how the visualization will be embedded.
2. Existing component conventions, styling tokens, and responsive layout patterns.
3. State management, accessibility utilities, and reusable controls or panels.
4. Build tooling and available typecheck, lint, test, and build commands.

Reuse existing patterns and dependencies. The directory layout in this specification is illustrative, not a mandate to restructure the application.

## 4. Architecture

```text
Topology data
  ├── containers / logical boundaries
  ├── nodes / resources
  ├── edges / connections
  └── flows / ordered steps
          |
          v
Validation and derived lookups
          |
          v
Generic React topology renderer + interaction state
          ├── inline SVG
          ├── flow controls and step narrative
          ├── resource inspector
          └── packet animation
```

Keep architecture data separate from presentation and interaction logic. Renderers may contain generic geometry calculations, but must not contain resource-specific IDs, coordinates, routes, or narrative text.

## 5. Topology data contract

The following types define the baseline contract. Equivalent project-conformant types are acceptable if they preserve these semantics.

```ts
type Point = [number, number];
type EdgeType = 'forward' | 'return' | 'blocked' | 'alternate';

interface TopologyNode {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  title: string;
  subtitle?: string;
  description?: string;
  group?: string; // Resource type or category; not container membership.
  containerId?: string;
  metadata?: Record<string, string>;
}

interface TopologyContainer {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  title: string;
  subtitle?: string;
  parentId?: string;
}

interface TopologyEdge {
  id: string;
  source: string; // Node ID.
  target: string; // Node ID.
  points: Point[]; // Ordered from source to target.
  type?: EdgeType; // Defaults to forward.
}

interface FlowStep {
  nodeId: string;
  edgeIds: string[]; // Ordered edges traversed to reach this step.
  title: string;
  description?: string;
}

interface TopologyFlow {
  id: string;
  title: string;
  description?: string;
  steps: FlowStep[];
}

interface TopologyDefinition {
  id: string;
  title: string;
  description?: string;
  containers: TopologyContainer[];
  nodes: TopologyNode[];
  edges: TopologyEdge[];
  flows: TopologyFlow[];
}
```

### Geometry and relationships

- All coordinates use the same SVG user coordinate system. Container nesting does not introduce relative coordinates.
- Node and container coordinates identify the top-left corner; dimensions must be positive and coordinates finite.
- `containerId` associates a node with a boundary. `parentId` associates a container with a containing boundary; nesting must be acyclic.
- Edge point arrays must contain at least two finite points. Authors place endpoints on the appropriate node boundaries and supply routing points; automatic routing is not required.
- Edge direction follows `source` to `target`, including return edges. The `return` type changes styling, not traversal direction.
- A blocked edge ends at the denial/enforcement node; it must not depict successful traversal to a protected resource.
- Bounds for the SVG `viewBox` should be derived from node rectangles, container rectangles, and edge points, with padding for labels, markers, and focus indicators.

### Flow semantics and validation

- IDs must be unique within each collection. Every referenced node, edge, and container must exist.
- A flow must contain at least one step. Its first step has no incoming edges (`edgeIds: []`).
- Each later step must provide an ordered, connected edge sequence from the previous step's node to the current step's node. Intermediate nodes on that sequence belong to the highlighted flow, even if they have no numbered step.
- Repeated visits to a node are valid. Step numbers identify visits, not unique nodes; their markers must remain distinguishable.
- Validate data before rendering. Report invalid references, geometry, or flow continuity with actionable IDs and show a non-crashing error state instead of a misleading diagram.

Example flow fragment, assuming all referenced nodes and edges exist:

```ts
const requestFlow: TopologyFlow = {
  id: 'request',
  title: 'Allowed request',
  steps: [
    { nodeId: 'edge', edgeIds: [], title: 'Request originates at the edge' },
    { nodeId: 'gateway', edgeIds: ['edge-gateway'], title: 'Enter the network' },
    { nodeId: 'firewall', edgeIds: ['gateway-firewall'], title: 'Evaluate policy' },
    { nodeId: 'service', edgeIds: ['firewall-service'], title: 'Reach the service' },
  ],
};
```

## 6. SVG rendering

Render a responsive inline `<svg>` with a `viewBox`. Render boundaries as labeled shapes, nodes as resource cards with a title and optional subtitle, and edges as `<path>` elements generated from their point arrays.

Define arrowheads in `<defs>` and apply them with `marker-end`. Namespace marker and accessibility IDs per component instance so multiple diagrams can coexist.

Use the following paint order:

```tsx
<g className="topology-containers" />
<g className="topology-edges" />
<g className="topology-highlighted-edges" />
<g className="topology-nodes" />
<g className="topology-step-markers" />
<g className="topology-packets" />
```

Render parent containers before children within the container layer. Highlight overlays, step markers, and packet markers must not intercept node interactions or create duplicate accessible controls.

Distinguish forward, return, blocked, and alternate edges using more than color alone, such as dash patterns, labels, or symbols. Provide a legend. Preserve legibility and focus visibility when elements are dimmed.

## 7. Interaction model

Maintain explicit state for the selected flow, display mode (`whole-path` or `step`), active step index, playback status, and inspected node. Derive highlighted elements from topology data rather than maintaining duplicate mutable lists.

### Flow controls and state transitions

| Action | Required behavior |
| --- | --- |
| Select a flow | Clear node inspection, stop prior playback, enter step mode at index `0`, highlight the flow, and dim unrelated elements. |
| Back / Next | Pause playback, enter step mode, and move one step within bounds. Disable controls at the corresponding boundary. |
| Play | Enter step mode and advance through steps at a documented, configurable interval. At the last step, restart from index `0`. |
| Pause | Stop automatic advancement and packet motion without changing the active step. |
| Reach the final step | Allow its playback interval to finish, then stop; do not loop automatically. |
| Reset | Stop playback and return the selected flow to step `0`; preserve the selected flow. |
| Whole Path | Stop playback and show the entire selected flow with equal emphasis; retain the last step index for returning to step mode. |
| Clear flow / Escape | Stop playback, clear flow and node selection, and restore the unfiltered topology. |

Disable flow controls when no flow is selected. In whole-path mode, Back and Next operate relative to the retained step index. Show numbered markers for every step in the selected flow.

In step mode, distinguish the current node and its incoming edges from the remainder of the selected flow. Update a narrative panel with the step title, description, and position (for example, “Step 2 of 5”). Keep the active node visible within the diagram's scroll region without page jumps or automatic focus theft.

### Node inspection and selection precedence

- Clicking a node or activating it with Enter or Space opens an inspector containing its title, description, resource group, and metadata. Related resources may also be shown.
- Node selection exits flow mode and stops playback. Highlight the selected node, its directly connected edges, and their endpoint nodes; dim unrelated elements.
- Closing the inspector clears node selection and restores the unfiltered topology. Restore focus to the initiating node when appropriate.
- Selecting a flow clears node inspection. Flow highlighting and node-neighborhood highlighting must not compete.

### Keyboard navigation

Support Left Arrow, Right Arrow, and Escape within the focused diagram or its controls. Arrow keys invoke Back and Next when a flow is selected. Do not intercept keys in text inputs or install page-wide shortcuts that conflict with normal navigation.

## 8. Packet animation and playback lifecycle

- During playback, animate a packet along the current step's incoming edges, in `edgeIds` order and source-to-target direction. A step with no incoming edges uses the playback interval without a packet.
- Use `SVGPathElement.getTotalLength()`, `SVGPathElement.getPointAtLength()`, and `requestAnimationFrame()`. Do not use CSS motion paths.
- Use elapsed time rather than frame count. Keep automatic advancement and animation timing consistent; missing or zero-length rendered paths must not cause exceptions or stall playback.
- Cancel animation frames and playback timers on pause, selection changes, reset, clear, topology replacement, and unmount. Replacing the topology clears interaction state so stale IDs cannot remain selected.
- Honor changes to `prefers-reduced-motion`: disable packet motion and smooth scrolling. Explicitly requested playback may continue as discrete step updates with the same controls and narrative.

## 9. Accessibility and responsive behavior

- Give the diagram an accessible name and description. Choose SVG/group semantics that preserve keyboard-accessible descendants; do not hide interactive nodes behind an image-only role.
- Make nodes keyboard-selectable with accessible names, logical focus order, visible focus indicators, and selection state conveyed to assistive technology.
- Use native buttons and labeled controls outside the SVG where practical. Expose disabled and playback states programmatically.
- Announce active-step changes through an appropriately scoped, polite ARIA live region; do not announce animation frames.
- Keep explanatory text and the inspector available as readable HTML. Do not rely on hover-only content.
- Scale through the `viewBox` while preserving readable labels. On narrow screens, use a minimum readable diagram width and horizontal scrolling rather than shrinking text indefinitely.
- Stack controls and panels as needed on narrow screens. Scrolling and focus handling must remain usable with keyboard navigation and browser zoom.

## 10. Suggested module structure

Adapt this layout to the application's established conventions:

```text
src/features/topology/
  components/
    Topology.tsx
    TopologyNode.tsx
    TopologyEdge.tsx
    TopologyControls.tsx
    TopologyInspector.tsx
  hooks/
    useTopology.ts
    usePacketAnimation.ts
  model/
    topology.types.ts
    topology.utils.ts
  data/
    exampleTopology.ts
```

The root component owns composition; model utilities handle validation, bounds, paths, and relationship lookups; the interaction hook owns transitions; the animation hook owns SVG path sampling and cleanup. Dataset modules contain architecture-specific content only.

## 11. Example topology

Provide a realistic, synthetic topology with multiple boundaries and enough resources to demonstrate:

1. A normal request reaching an allowed service.
2. A return path with explicitly directed return edges.
3. A blocked request terminating at an enforcement point.

Prefer examples relevant to this repository's [reference architecture](reference-architecture.md), such as an agent runtime, policy enforcement point, and protected API. Clearly distinguish control-plane policy evaluation from data-plane requests; a denied flow must not imply access to the protected API.

## 12. Acceptance criteria and verification

- [ ] The feature is integrated into an existing application page and reuses established styling and controls.
- [ ] Replacing the dataset changes the architecture without modifying rendering components.
- [ ] Containers, nodes, directed edges, semantic edge styles, and all three example flows render correctly.
- [ ] Invalid data produces actionable diagnostics and a safe error state.
- [ ] Flow selection, step navigation, playback, reset, whole-path mode, and clearing follow the specified transitions.
- [ ] Node inspection and neighborhood highlighting work with mouse and keyboard and obey selection precedence.
- [ ] Packet motion follows the declared SVG paths and stops cleanly on state changes or unmount.
- [ ] Reduced-motion preferences disable packet motion without disabling access to flow information.
- [ ] Multiple diagram instances have independent state and collision-free SVG IDs.
- [ ] Labels, controls, focus indicators, and the inspector remain usable on narrow screens and with browser zoom.

When the existing test setup supports them, add automated tests for model validation, path and bounds generation, flow membership, step bounds, mode transitions, selection precedence, playback completion, cleanup, topology replacement, and reduced-motion handling. Use browser-level tests or manual checks for SVG geometry, packet placement, keyboard focus, scrolling, and accessible naming where the test environment lacks SVG APIs.

Run the project's existing typecheck, lint, tests, and build commands as available. Resolve issues introduced by the implementation and report any unavailable checks or pre-existing failures. This verification applies to implementing the feature; editing this specification alone does not require building the feature.
