import { createFileRoute } from "@tanstack/react-router";
import { CheckoutScreen, checkoutSearch } from "@/components/site/Checkout";
import { pageMeta } from "@/components/site/Content";

export const Route = createFileRoute("/checkout_/status")({
  validateSearch: checkoutSearch,
  head: () => pageMeta("Payment status", "Follow your invoice, bank reconciliation and purchase access.", { private: true }),
  component: function CheckoutPage() { return <CheckoutScreen stage="status" id={Route.useSearch().order} />; },
});

