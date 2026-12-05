import assert from "node:assert/strict";
import {
  layoutRows,
  reorderPanels,
  type DashboardLayout,
  type PanelInstance,
} from "./layout";

function p(
  id: string,
  span: PanelInstance["span"],
  order: number
): PanelInstance {
  return { id, enabled: true, span, order };
}

function main() {
  const panels = [
    p("focus_plan", "full", 10),
    p("struggles", "main", 20),
    p("strengths", "side", 30),
    p("recent_sessions", "full", 40),
  ];
  const rows = layoutRows(panels);
  assert.equal(rows.length, 3);
  assert.equal(rows[0]!.kind, "full");
  if (rows[0]!.kind === "full") assert.equal(rows[0].panel.id, "focus_plan");
  assert.equal(rows[1]!.kind, "grid");
  if (rows[1]!.kind === "grid") {
    assert.deepEqual(
      rows[1].main.map((x) => x.id),
      ["struggles"]
    );
    assert.deepEqual(
      rows[1].side.map((x) => x.id),
      ["strengths"]
    );
  }
  assert.equal(rows[2]!.kind, "full");

  const layout: DashboardLayout = {
    version: 1,
    panels: [p("a", "main", 10), p("b", "main", 20), p("c", "main", 30)],
  };
  const moved = reorderPanels(layout, "c", "a");
  assert.deepEqual(
    moved.panels.map((x) => x.id),
    ["c", "a", "b"]
  );

  console.log("layout-rows tests ok");
}

main();
