import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { buildImageReview, imageReviewNeedsAttention } from "./import-image-review";

describe("buildImageReview", () => {
  it("flags drafts that need a figure but have no image", () => {
    const r = buildImageReview(
      [
        {
          problemId: "p1",
          promptMd: "In the figure below, triangle ABC has vertices…",
          sourceNumbers: "12",
          topic: "Geometry",
          imageUrls: [],
        },
      ],
      []
    );
    assert.equal(r.draftsNeedingImages.length, 1);
    assert.equal(r.draftsNeedingImages[0].problemId, "p1");
    assert.ok(imageReviewNeedsAttention(r));
  });

  it("lists unlinked embedded figures as orphans", () => {
    const r = buildImageReview(
      [
        {
          problemId: "p1",
          promptMd: "What is 2+2?",
          sourceNumbers: "1",
          imageUrls: [],
        },
      ],
      [
        {
          page: 2,
          index: 1,
          kind: "embedded",
          relUrl: "/uploads/problems/job/p2-e1.png",
        },
      ]
    );
    assert.equal(r.orphanImages.length, 1);
    assert.equal(r.imageGallery.length, 1);
    assert.equal(r.imageGallery[0].autoLinked, false);
  });

  it("does not flag orphans for linked images", () => {
    const url = "/uploads/problems/job/p2-e1.png";
    const r = buildImageReview(
      [
        {
          problemId: "p1",
          promptMd: "See the figure. Find the area of triangle ABC…",
          sourceNumbers: "5",
          imageUrls: [url],
        },
      ],
      [{ page: 2, index: 1, kind: "embedded", relUrl: url }]
    );
    assert.equal(r.orphanImages.length, 0);
    assert.equal(r.draftsNeedingImages.length, 0);
    assert.equal(r.imageGallery[0].autoLinked, true);
    assert.equal(r.imageGallery[0].suggestedSourceNumbers, "5");
  });
});
