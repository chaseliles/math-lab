import { requireUser } from "@/lib/session";
import { PageHero, PageShell } from "@/components/ui/PageHero";
import { ProductTourClient } from "@/components/tour/ProductTourClient";
import { TOUR_UPDATED } from "@/lib/product-tour";

export default async function StudentTourPage() {
  const user = await requireUser();
  const staff = user.role === "INSTRUCTOR" || user.role === "ADMIN";

  return (
    <PageShell>
      <PageHero
        accent="student"
        badge="Demo"
        title="Product"
        titleAccent="Tour"
        description="A walkthrough of where students go for practice, mocks, shortcuts, and progress. Staff can also switch to the instructor track."
        stats={[
          {
            label: "updated",
            value: TOUR_UPDATED.slice(5),
            tone: "text-teal-300",
          },
        ]}
      />
      <ProductTourClient
        initialAudience="student"
        allowSwitch={staff}
      />
    </PageShell>
  );
}
