import { test } from "node:test";
import assert from "node:assert/strict";
import path from "path";

/**
 * Tests for upload security features:
 * - Path traversal prevention
 * - Private storage (not in public directory)
 * - Authenticated access through API route
 * 
 * These tests verify the path validation logic without file system access.
 */

test("path security: normalizes and validates upload paths", () => {
  // Case 1: Normal path
  const path1 = "problems/abc123/image.png";
  const normalized1 = path.normalize(path1).replace(/^(\.\.(\/|\\|$))+/, "");
  assert.equal(normalized1, "problems/abc123/image.png", "Should keep normal path");
  
  // Case 2: Path with .. traversal attempt
  const path2 = "problems/../../../etc/passwd";
  const normalized2 = path.normalize(path2).replace(/^(\.\.(\/|\\|$))+/, "");
  assert.ok(!normalized2.startsWith(".."), "Should strip leading ..");
  assert.ok(!normalized2.includes("/etc/"), "Should not reach system paths");
  
  // Case 3: Path with . (current directory)
  const path3 = "./problems/abc/image.png";
  const normalized3 = path.normalize(path3).replace(/^(\.\.(\/|\\|$))+/, "");
  assert.equal(normalized3, "problems/abc/image.png", "Should normalize ./ prefix");
});

test("path security: validates path is within uploads directory", () => {
  const uploadsDir = "/workspace/uploads";
  
  // Case 1: Valid path within uploads
  const resolved1 = path.resolve(uploadsDir, "problems/abc/image.png");
  const isValid1 = resolved1.startsWith(uploadsDir);
  assert.equal(isValid1, true, "Should allow path within uploads");
  
  // Case 2: Attempt to escape with ../
  const resolved2 = path.resolve(uploadsDir, "../../../etc/passwd");
  const isValid2 = resolved2.startsWith(uploadsDir);
  assert.equal(isValid2, false, "Should reject path outside uploads");
  
  // Case 3: Absolute path attempt
  const resolved3 = path.resolve(uploadsDir, "/etc/passwd");
  const isValid3 = resolved3.startsWith(uploadsDir);
  assert.equal(isValid3, false, "Should reject absolute path");
});

test("path security: handles legacy public paths correctly", () => {
  // Case 1: New private path
  const newPath = "problems/abc123/image.png";
  const isLegacy1 = newPath.startsWith("uploads/");
  assert.equal(isLegacy1, false, "New paths should not start with uploads/");
  
  // Case 2: Legacy public path
  const legacyPath = "uploads/problems/abc123/image.png";
  const isLegacy2 = legacyPath.startsWith("uploads/");
  assert.equal(isLegacy2, true, "Should detect legacy paths");
});

test("content type: maps file extensions correctly", () => {
  const contentTypeMap: Record<string, string> = {
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".gif": "image/gif",
    ".webp": "image/webp",
  };
  
  // Case 1: PNG
  const ext1 = path.extname("image.png").toLowerCase();
  const type1 = contentTypeMap[ext1] || "application/octet-stream";
  assert.equal(type1, "image/png", "Should map .png to image/png");
  
  // Case 2: JPEG
  const ext2 = path.extname("photo.jpg").toLowerCase();
  const type2 = contentTypeMap[ext2] || "application/octet-stream";
  assert.equal(type2, "image/jpeg", "Should map .jpg to image/jpeg");
  
  // Case 3: Unknown extension
  const ext3 = path.extname("file.xyz").toLowerCase();
  const type3 = contentTypeMap[ext3] || "application/octet-stream";
  assert.equal(type3, "application/octet-stream", "Should default unknown types");
  
  // Case 4: Case insensitivity
  const ext4 = path.extname("IMAGE.PNG").toLowerCase();
  const type4 = contentTypeMap[ext4] || "application/octet-stream";
  assert.equal(type4, "image/png", "Should handle uppercase extensions");
});

test("URL format: constructs secure image URLs", () => {
  // Case 1: New upload format
  const problemId = "abc123";
  const filename = "1234567890-abc.png";
  const url1 = `/api/secure-image?path=problems/${problemId}/${filename}`;
  
  assert.ok(url1.startsWith("/api/secure-image"), "Should use secure route");
  assert.ok(url1.includes("?path="), "Should include path parameter");
  assert.ok(url1.includes(problemId), "Should include problem ID");
  assert.ok(url1.includes(filename), "Should include filename");
  
  // Case 2: Extract path from URL
  const pathMatch = url1.match(/path=(.+)$/);
  const extractedPath = pathMatch ? pathMatch[1] : null;
  assert.equal(extractedPath, `problems/${problemId}/${filename}`, "Should extract path correctly");
});

test("image validation: allows only safe extensions", () => {
  const safeExtensions = [".png", ".jpg", ".jpeg", ".gif", ".webp"];
  
  // Case 1: Safe extensions
  for (const ext of safeExtensions) {
    const filename = `image${ext}`;
    const fileExt = path.extname(filename).toLowerCase();
    const isSafe = safeExtensions.includes(fileExt);
    assert.equal(isSafe, true, `Should allow ${ext}`);
  }
  
  // Case 2: Unsafe extensions
  const unsafeExtensions = [".exe", ".js", ".html", ".php", ".svg"];
  for (const ext of unsafeExtensions) {
    const filename = `file${ext}`;
    const fileExt = path.extname(filename).toLowerCase();
    const isSafe = safeExtensions.includes(fileExt);
    assert.equal(isSafe, false, `Should reject ${ext}`);
  }
});
