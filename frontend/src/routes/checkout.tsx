import { createFileRoute } from "@tanstack/react-router";
import { CheckoutScreen, checkoutSearch } from "@/components/site/Checkout";
import { pageMeta } from "@/components/site/Content";

export const Route = createFileRoute("/checkout")({
  validateSearch: checkoutSearch,
  head: () => pageMeta("UPI checkout", "Review your Northfield invoice and verified recipient details.", { private: true }),
  component: function CheckoutPage() { return <CheckoutScreen stage="payment" id={Route.useSearch().order} />; },
});

