import { createFileRoute, Link } from "@tanstack/react-router";
import { pageMeta } from "@/components/site/Content";
import { PageIntro } from "@/components/site/PageIntro";

export const Route = createFileRoute("/legal")({
  head: () => pageMeta("Preview policies", "Privacy, service terms and template license information for the local Northfield Studio preview."),
  component: Legal,
});

function Legal() {
  return (
    <>
      <PageIntro eyebrow="Policies" title={<>Clear by <span className="kit-highlight">design.</span></>} animate={false}>Project briefs and booking requests are saved by the studio. Use fictional information in the sample workspaces and checkout.</PageIntro>
      <article className="container-x section-space space-y-8 legal-content">
        <section id="privacy" className="legal-section"><h2 className="display-md">Privacy</h2><p>We save your submitted contact and project details to respond to your request. Demo workspace and checkout changes stay in this browser. Reset demo in <Link to="/console" search={{ tab: "settings" }}>Console settings</Link> restores the browser’s sample records.</p></section>
        <section id="terms" className="legal-section"><h2 className="display-md">Service terms</h2><p>A booking request records your preferred time. It still needs studio confirmation. For paid projects, scope, revision limits, delivery, hosting and renewal terms will be set out in a written quote.</p></section>
        <section id="templates" className="legal-section"><h2 className="display-md">Templates and refunds</h2><p>Catalogue details and prices illustrate proposed packs. Checkout uses a sample reference and does not collect money. A verified demo order unlocks its sample artwork in My Library.</p></section>
      </article>
    </>
  );
}
