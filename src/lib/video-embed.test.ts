import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { parseVideoEmbed } from "./video-embed";

describe("parseVideoEmbed", () => {
  it("parses youtube watch urls", () => {
    const e = parseVideoEmbed(
      "https://www.youtube.com/watch?v=dQw4w9WgXcQ"
    );
    assert.equal(e?.provider, "youtube");
    assert.ok(e?.embedUrl.includes("youtube-nocookie.com/embed/dQw4w9WgXcQ"));
  });

  it("parses youtu.be", () => {
    const e = parseVideoEmbed("https://youtu.be/dQw4w9WgXcQ");
    assert.equal(e?.provider, "youtube");
  });

  it("parses vimeo", () => {
    const e = parseVideoEmbed("https://vimeo.com/123456789");
    assert.equal(e?.provider, "vimeo");
    assert.ok(e?.embedUrl.includes("player.vimeo.com/video/123456789"));
  });

  it("returns null for plain sites", () => {
    assert.equal(parseVideoEmbed("https://example.org/math"), null);
  });
});
