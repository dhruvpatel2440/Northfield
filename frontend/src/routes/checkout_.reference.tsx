import { createFileRoute } from "@tanstack/react-router";
import { CheckoutScreen, checkoutSearch } from "@/components/site/Checkout";
import { pageMeta } from "@/components/site/Content";

export const Route = createFileRoute("/checkout_/reference")({
  validateSearch: checkoutSearch,
  head: () => pageMeta("Payment reference", "Submit payment evidence for independent bank reconciliation.", { private: true }),
  component: function CheckoutPage() { return <CheckoutScreen stage="reference" id={Route.useSearch().order} />; },
});

