import { PrismaClient, type ContestType } from "@prisma/client";
import bcrypt from "bcryptjs";
import { DEFAULT_RULES } from "../src/lib/scoring";
import { SHORTCUT_LIBRARY } from "../src/lib/shortcut-library";

const prisma = new PrismaClient();

/**
 * Default seed is SAFE: upserts demo users/course/packs and only adds Demo
 * problems if none exist. It does NOT wipe imported content.
 *
 * Full reset (destructive): FORCE_SEED=1 npm run db:seed
 */
async function main() {
  const force = process.env.FORCE_SEED === "1" || process.env.FORCE_SEED === "true";

  if (force) {
    console.warn(
      "FORCE_SEED=1: wiping ALL data including imported problems…"
    );
    await prisma.attemptAnswer.deleteMany();
    await prisma.attemptSession.deleteMany();
    await prisma.assignmentProblem.deleteMany();
    await prisma.assignment.deleteMany();
    await prisma.problemBankItem.deleteMany();
    await prisma.resource.deleteMany();
    await prisma.lesson.deleteMany();
    await prisma.module.deleteMany();
    await prisma.enrollment.deleteMany();
    await prisma.courseInstructor.deleteMany();
    await prisma.importJob.deleteMany();
    await prisma.course.deleteMany();
    await prisma.shortcut.deleteMany();
    await prisma.videoLink.deleteMany();
    await prisma.scoringPack.deleteMany();
    await prisma.aiThread.deleteMany();
    await prisma.usageEvent.deleteMany();
    await prisma.auditLog.deleteMany();
    await prisma.siteFeedback.deleteMany();
    await prisma.user.deleteMany();
    await prisma.systemConfig.deleteMany();
  }

  const passwordHash = await bcrypt.hash("mathlab123", 10);

  await prisma.user.upsert({
    where: { username: "admin" },
    update: { 
      passwordHash, 
      role: "ADMIN", 
      name: "Site Admin", 
      active: true,
      requirePasswordChange: true,
    },
    create: {
      username: "admin",
      name: "Site Admin",
      passwordHash,
      role: "ADMIN",
      requirePasswordChange: true,
    },
  });

  const instructor = await prisma.user.upsert({
    where: { username: "instructor" },
    update: {
      passwordHash,
      role: "INSTRUCTOR",
      name: "Demo Coach",
      active: true,
      requirePasswordChange: true,
    },
    create: {
      username: "instructor",
      name: "Demo Coach",
      passwordHash,
      role: "INSTRUCTOR",
      requirePasswordChange: true,
    },
  });

  const student = await prisma.user.upsert({
    where: { username: "student" },
    update: {
      passwordHash,
      role: "STUDENT",
      name: "Practice Student",
      active: true,
      requirePasswordChange: true,
    },
    create: {
      username: "student",
      name: "Practice Student",
      passwordHash,
      role: "STUDENT",
      requirePasswordChange: true,
    },
  });

  const packs: ContestType[] = ["NUMBER_SENSE", "CALCULATOR", "MATHEMATICS"];
  for (const contest of packs) {
    const existing = await prisma.scoringPack.findFirst({
      where: { contest, isDefault: true },
    });
    if (!existing) {
      await prisma.scoringPack.create({
        data: {
          contest,
          name: `${contest} HS Default`,
          description: "Default high-school style scoring pack",
          rulesJson: JSON.stringify(DEFAULT_RULES[contest]),
          isDefault: true,
        },
      });
    }
  }

  let course = await prisma.course.findUnique({ where: { joinCode: "MATH01" } });
  if (!course) {
    course = await prisma.course.create({
      data: {
        title: "Demo Math Team",
        description:
          "Sample course: mental math, calculator, and general math practice.",
        joinCode: "MATH01",
        contestTags: JSON.stringify(packs),
        ownerId: instructor.id,
        instructors: {
          create: { userId: instructor.id, role: "OWNER" },
        },
      },
    });
  } else {
    await prisma.courseInstructor.upsert({
      where: {
        courseId_userId: { courseId: course.id, userId: instructor.id },
      },
      update: { role: "OWNER" },
      create: {
        courseId: course.id,
        userId: instructor.id,
        role: "OWNER",
      },
    });
  }

  for (const userId of [student.id, instructor.id]) {
    await prisma.enrollment.upsert({
      where: {
        userId_courseId: { userId, courseId: course.id },
      },
      update: {},
      create: { userId, courseId: course.id },
    });
  }

  // Skip adding demo bank if any non-demo (or any) content already exists unless forced
  const existingProblemCount = await prisma.problemBankItem.count();
  const demoCount = await prisma.problemBankItem.count({
    where: { sourceMeet: "Demo" },
  });
  if (existingProblemCount > 0 && demoCount > 0 && !force) {
    console.log(
      `Seed (safe): kept ${existingProblemCount} problem(s) in bank; demo users upserted.`
    );
    console.log("  admin / mathlab123");
    console.log("  instructor / mathlab123");
    console.log("  student / mathlab123");
    console.log("  Course join code: MATH01");
    console.log("  Full wipe only with: FORCE_SEED=1 npm run db:seed");
    return;
  }

  // Demo problem bank (original sample items)
  type Demo = {
    contest: ContestType;
    topic: string;
    promptMd: string;
    answerType: "MULTIPLE_CHOICE" | "NUMBER" | "EXPRESSION" | "TEXT";
    canonicalAnswer: string;
    interactionJson?: string;
    difficulty?: number;
    tags?: string[];
    solutionMd?: string;
    wikiMd?: string;
    tolerance?: number;
  };

  function wikiFor(topic: string, extra?: string): string {
    const base: Record<string, string> = {
      Geometry:
        "**What to know**\n- Right triangles: Pythagorean theorem $a^2+b^2=c^2$\n- Area of triangle $\\frac12 bh$; specials $30\\!^\\circ\\!$-$60\\!^\\circ\\!$-$90\\!^\\circ$ and $45\\!^\\circ\\!$-$45\\!^\\circ\\!$-$90\\!^\\circ$\n- Circles: $A=\\pi r^2$, sector $=\\frac{\\theta}{360}\\pi r^2$\n\n**Steps**\n1. Sketch and label known sides/angles.\n2. Identify the formula or congruence/similarity tool.\n3. Solve carefully; check units.\n\n**Watch out**\n- Radius vs diameter; degrees vs radians.",
      "Algebra I":
        "**What to know**\n- Isolate the variable; reverse operations in reverse order.\n- Distributive property $a(b+c)=ab+ac$.\n\n**Steps**\n1. Expand parentheses.\n2. Combine like terms.\n3. Move variables to one side, constants to the other.\n4. Divide/multiply to finish.\n\n**Watch out**\n- Sign errors when moving terms.",
      "Algebra II":
        "**What to know**\n- Function notation $f(a)$ means plug $x=a$ into $f$.\n- Factoring, quadratics, exponents rules.\n\n**Steps**\n1. Substitute carefully.\n2. Simplify powers and products.\n3. Check arithmetic.\n\n**Watch out**\n- $(x+y)^2 \\neq x^2+y^2$.",
      "Pre-calculus":
        "**What to know**\n- Unit circle: $\\sin(\\pi/6)=1/2$, $\\cos(\\pi/6)=\\sqrt3/2$, etc.\n- Trig identities and inverse functions.\n\n**Steps**\n1. Recognize the standard angle or form.\n2. Use the identity or unit-circle value.\n3. Rationalize if needed.\n\n**Watch out**\n- Degree vs radian mode.",
      Calculus:
        "**What to know**\n- Power rule $\\frac{d}{dx}x^n = n x^{n-1}$.\n- Evaluate derivatives at a point after differentiating.\n\n**Steps**\n1. Differentiate the expression.\n2. Plug in the given $x$.\n3. Simplify.\n\n**Watch out**\n- Don't plug in $x$ before differentiating.",
      Statistics:
        "**What to know**\n- $z = \\dfrac{x-\\mu}{\\sigma}$.\n- Mean, SD, normal curve basics.\n\n**Steps**\n1. Identify $\\mu$, $\\sigma$, and $x$.\n2. Compute $z$.\n3. Interpret if asked.\n\n**Watch out**\n- Use population vs sample SD only as stated.",
      Arithmetic:
        "**What to know**\n- Mental strategies: factor, break apart, use identities.\n\n**Steps**\n1. Look for an easy rewrite (e.g. $25\\times n = 100\\times n/4$).\n2. Compute left-to-right carefully.\n\n**Watch out**\n- Order of operations.",
      Percents:
        "**What to know**\n- $x\\%$ of $n = \\frac{x}{100}\\cdot n$.\n- Common: $10\\%=n/10$, $5\\%=n/20$, $25\\%=n/4$.\n\n**Steps**\n1. Convert percent to a fraction or decimal.\n2. Multiply.\n\n**Watch out**\n- \"Of\" means multiply.",
      Numerical:
        "**What to know**\n- Estimate first; store intermediates on the calculator.\n- Mind precision / significant figures if required.\n\n**Steps**\n1. Enter expressions carefully (parentheses!).\n2. Round only at the end if asked.\n\n**Watch out**\n- DEG vs RAD for trig.",
      Stated:
        "**What to know**\n- Translate words → formula (interest $I=Prt$, distance $d=rt$, etc.).\n\n**Steps**\n1. List knowns and unknowns.\n2. Pick the formula.\n3. Solve with calculator.\n\n**Watch out**\n- Units (years, months, percent as decimal).",
    };
    const body = base[topic] ||
      `**What to know**\n- Review core ideas for **${topic || "this topic"}**.\n\n**Steps**\n1. Read the problem carefully.\n2. Choose a method.\n3. Check reasonableness.\n\n**Watch out**\n- Algebraic and arithmetic slips.`;
    return extra ? `${body}\n\n${extra}` : body;
  }

  // Two made-up sample problems so a fresh install has something to practice.
  // Add your own problems through the instructor Content Studio or the importer.
  const demos: Demo[] = [
    {
      contest: "NUMBER_SENSE",
      topic: "Arithmetic",
      promptMd: "Compute mentally: $48 \\times 25$",
      answerType: "NUMBER",
      canonicalAnswer: "1200",
      difficulty: 2,
      tags: ["sample", "multiply-by-25"],
      solutionMd: "$48 \\times 25 = \\frac{48}{4} \\times 100 = 1200$.",
    },
    {
      contest: "MATHEMATICS",
      topic: "Algebra I",
      promptMd: "If $3x - 7 = 11$, what is $x$?",
      answerType: "MULTIPLE_CHOICE",
      canonicalAnswer: "C",
      interactionJson: JSON.stringify({
        choices: [
          { id: "A", label: "$4$" },
          { id: "B", label: "$5$" },
          { id: "C", label: "$6$" },
          { id: "D", label: "$7$" },
          { id: "E", label: "$18$" },
        ],
      }),
      difficulty: 1,
      tags: ["sample", "linear-equations"],
      solutionMd: "Add $7$: $3x = 18$, so $x = 6$.",
    },
  ];

  // Only create Demo items when bank is empty (or FORCE_SEED wiped it)
  if (existingProblemCount === 0 || force) {
    for (const d of demos) {
      const tol =
        "tolerance" in d &&
        typeof (d as { tolerance?: number }).tolerance === "number"
          ? (d as { tolerance: number }).tolerance
          : 0.01;
      await prisma.problemBankItem.create({
        data: {
          contest: d.contest,
          topic: d.topic,
          promptMd: d.promptMd,
          answerType: d.answerType,
          canonicalAnswer: d.canonicalAnswer,
          interactionJson: d.interactionJson || "{}",
          difficulty: d.difficulty ?? 3,
          tagsJson: JSON.stringify(d.tags || []),
          solutionMd: d.solutionMd || "",
          wikiMd: d.wikiMd || wikiFor(d.topic),
          status: "PUBLISHED",
          sourceMeet: "Demo",
          sourceYear: 2026,
          authorId: instructor.id,
          courseId: course.id,
          tolerance: tol,
        },
      });
    }
  } else {
    console.log(
      `Seed (safe): skipped demo create; ${existingProblemCount} problem(s) already present.`
    );
  }

  // Upsert the sample shortcut library by title (safe seed never deletes custom cards).
  let shortcutAdded = 0;
  let shortcutUpdated = 0;
  for (const s of SHORTCUT_LIBRARY) {
    const existing =
      (await prisma.shortcut.findFirst({
        where: { contest: s.contest, position: s.position },
      })) ||
      (await prisma.shortcut.findFirst({
        where: { title: s.title, contest: s.contest },
      }));
    if (existing) {
      await prisma.shortcut.update({
        where: { id: existing.id },
        data: {
          topic: s.topic,
          title: s.title,
          bodyMd: s.bodyMd,
          position: s.position,
          published: true,
        },
      });
      shortcutUpdated++;
    } else {
      await prisma.shortcut.create({
        data: {
          contest: s.contest,
          topic: s.topic,
          title: s.title,
          bodyMd: s.bodyMd,
          position: s.position,
          published: true,
          authorId: instructor.id,
        },
      });
      shortcutAdded++;
    }
  }
  console.log(
    `Shortcuts library: +${shortcutAdded} new, ${shortcutUpdated} updated (${SHORTCUT_LIBRARY.length} in catalog).`
  );

  await prisma.systemConfig.create({
    data: {
      id: "default",
      json: JSON.stringify({
        schoolName: "Demo High School",
        allowSelfRegister: true,
        studentRegisterRole: "STUDENT",
      }),
    },
  });

  console.log("Seed complete.");
  console.log("  admin / mathlab123");
  console.log("  instructor / mathlab123");
  console.log("  student / mathlab123");
  console.log("  Course join code: MATH01");
}

main()
  .then(() => prisma.$disconnect())
  .catch(async (e) => {
    console.error(e);
    await prisma.$disconnect();
    process.exit(1);
  });
