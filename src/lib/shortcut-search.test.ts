import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  scoreShortcutMatch,
  smartSearchItems,
  SMART_MATCH_THRESHOLD,
} from "./shortcut-search";

const cards = [
  {
    id: "1",
    contest: "NUMBER_SENSE",
    topic: "Number theory",
    title: "Divisibility rules",
    text: "Rules for 2, 3, 4, 5, 7, 9, 11",
  },
  {
    id: "2",
    contest: "NUMBER_SENSE",
    topic: "Number theory",
    title: "Divisible by $7$",
    text: "Double last digit subtract from rest",
  },
  {
    id: "3",
    contest: "NUMBER_SENSE",
    topic: "Arithmetic",
    title: "Multiply by $11$",
    text: "Add consecutive digits",
  },
];

describe("library smart search", () => {
  it("matches divisible by 7 to divisibility / by 7 cards", () => {
    const hits = smartSearchItems(cards, "divisible by 7", {
      threshold: SMART_MATCH_THRESHOLD,
    });
    assert.ok(hits.length >= 1);
    const ids = hits.map((h) => h.id);
    assert.ok(ids.includes("1") || ids.includes("2"));
  });

  it("does not match unrelated multiply tip for divisible query", () => {
    const { score } = scoreShortcutMatch(cards[2], "divisible by 7");
    assert.ok(score < SMART_MATCH_THRESHOLD);
  });

  it("searches video-style text blobs", () => {
    const videos = [
      {
        id: "v1",
        contest: "NUMBER_SENSE",
        topic: "Mental math",
        title: "Speed tricks",
        text: "YouTube walkthrough of squaring shortcuts\nhttps://youtu.be/abc",
      },
    ];
    const hits = smartSearchItems(videos, "squaring", {
      threshold: SMART_MATCH_THRESHOLD * 0.5,
    });
    assert.equal(hits.length, 1);
    assert.equal(hits[0].id, "v1");
  });
});
