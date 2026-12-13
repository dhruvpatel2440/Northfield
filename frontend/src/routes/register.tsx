import { createFileRoute } from "@tanstack/react-router";
import { AccountPage } from "./login";
import { pageMeta } from "@/components/site/Content";

export const Route = createFileRoute("/register")({
  head: () => pageMeta("Create your account", "Create your Northfield client profile.", { private: true }),
  component: () => <AccountPage initialMode="signup" />,
});
