import { NextResponse } from "next/server";
import { promises as fs } from "fs";
import path from "path";
import { auth } from "@/lib/auth";

/**
 * Serve problem images through an authenticated route.
 * Images are stored outside the public directory and served with proper content-type.
 */
export async function GET(req: Request) {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }

    const url = new URL(req.url);
    const imagePath = url.searchParams.get("path");

    if (!imagePath) {
      return NextResponse.json({ error: "Path required" }, { status: 400 });
    }

    // Security: ensure path is within uploads directory and doesn't traverse up
    const normalizedPath = path.normalize(imagePath).replace(/^(\.\.(\/|\\|$))+/, "");
    
    // Check if this is a legacy path from public/uploads (for backward compatibility)
    let filePath: string;
    if (normalizedPath.startsWith("uploads/")) {
      // Legacy public path - redirect to private storage
      filePath = path.join(process.cwd(), normalizedPath);
    } else {
      // Expect path like "problems/{id}/{filename}"
      filePath = path.join(process.cwd(), "uploads", normalizedPath);
    }

    // Additional security: ensure resolved path is still within uploads
    const uploadsDir = path.join(process.cwd(), "uploads");
    const publicUploadsDir = path.join(process.cwd(), "public", "uploads");
    const resolvedPath = path.resolve(filePath);
    
    if (
      !resolvedPath.startsWith(uploadsDir) &&
      !resolvedPath.startsWith(publicUploadsDir)
    ) {
      return NextResponse.json(
        { error: "Invalid path" },
        { status: 403 }
      );
    }

    // Try private uploads first, fall back to public (for migration period)
    let fileBuffer: Buffer;
    let actualPath: string;
    
    try {
      actualPath = path.join(uploadsDir, normalizedPath.replace(/^uploads\//, ""));
      fileBuffer = await fs.readFile(actualPath);
    } catch {
      // Fall back to public directory (legacy)
      try {
        actualPath = path.join(publicUploadsDir, normalizedPath.replace(/^uploads\//, ""));
        fileBuffer = await fs.readFile(actualPath);
      } catch {
        return NextResponse.json({ error: "File not found" }, { status: 404 });
      }
    }

    // Determine content type from extension
    const ext = path.extname(actualPath).toLowerCase();
    const contentTypeMap: Record<string, string> = {
      ".png": "image/png",
      ".jpg": "image/jpeg",
      ".jpeg": "image/jpeg",
      ".gif": "image/gif",
      ".webp": "image/webp",
    };

    const contentType = contentTypeMap[ext] || "application/octet-stream";

    return new NextResponse(fileBuffer as unknown as BodyInit, {
      headers: {
        "Content-Type": contentType,
        "Cache-Control": "private, max-age=3600",
      },
    });
  } catch (err) {
    console.error("Secure image error:", err);
    return NextResponse.json(
      { error: "Failed to load image" },
      { status: 500 }
    );
  }
}
