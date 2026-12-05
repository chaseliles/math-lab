import { requireInstructor } from "@/lib/session";
import { PageHero, PageShell } from "@/components/ui/PageHero";
import { ProductTourClient } from "@/components/tour/ProductTourClient";
import { TOUR_UPDATED } from "@/lib/product-tour";

export default async function InstructorTourPage() {
  await requireInstructor();

  return (
    <PageShell>
      <PageHero
        accent="classroom"
        badge="Demo"
        title="Product"
        titleAccent="Tour"
        description="Show instructors and students where to go — content import, classroom tools, mocks, and ops. Switch tracks anytime."
        stats={[
          {
            label: "updated",
            value: TOUR_UPDATED.slice(5),
            tone: "text-teal-300",
          },
        ]}
      />
      <ProductTourClient initialAudience="instructor" allowSwitch />
    </PageShell>
  );
}
