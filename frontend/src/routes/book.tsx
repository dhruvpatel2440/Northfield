import { createFileRoute } from "@tanstack/react-router";
import { pageMeta } from "@/components/site/Content";
import { RequestLayout } from "@/components/site/RequestLayout";
import { PublicActionHandoff } from "@/components/site/PublicActionHandoff";
export const Route = createFileRoute("/book")({
  head: () =>
    pageMeta(
      "Book a discovery call",
      "Choose a preferred time for a Northfield Studio discovery call.",
    ),
  component: Booking,
});
function Booking() {
  return (
    <RequestLayout kind="booking">
      <PublicActionHandoff
        destination="/space?tab=meetings&action=booking"
        label="Continue your booking"
      />
    </RequestLayout>
  );
}
