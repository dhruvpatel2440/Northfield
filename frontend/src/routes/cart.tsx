import { createFileRoute } from "@tanstack/react-router";
import { CartScreen } from "@/components/site/Checkout";
import { pageMeta } from "@/components/site/Content";

export const Route = createFileRoute("/cart")({
  head: () => pageMeta("Cart", "Review selected Canva template packs."),
  component: CartScreen,
});
