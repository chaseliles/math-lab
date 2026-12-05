import { NextResponse } from "next/server";
import { expressionsEquivalentLocal } from "@/lib/grade";

/** Local stand-in for MATH_ENGINE_URL so expression grading works without Python. */
export async function POST(req: Request) {
  try {
    const body = await req.json();
    const student = String(body.student || "");
    const canonical = String(body.canonical || "");
    const local = expressionsEquivalentLocal(student, canonical);
    return NextResponse.json({
      equivalent: local.ok,
      reason: local.reason,
    });
  } catch (e) {
    return NextResponse.json(
      { equivalent: false, reason: e instanceof Error ? e.message : "check failed" },
      { status: 400 }
    );
  }
}
