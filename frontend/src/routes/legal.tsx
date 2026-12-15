import { createFileRoute, Link } from "@tanstack/react-router";
import { pageMeta } from "@/components/site/Content";
import { PageIntro } from "@/components/site/PageIntro";

export const Route = createFileRoute("/legal")({
  head: () => pageMeta("Service information", "Account data, project scope, payment review and template access at Northfield Studio."),
  component: Legal,
});

function Legal() {
  return (
    <>
      <PageIntro eyebrow="Service information" title={<>Clear by <span className="kit-highlight">design.</span></>} animate={false}>Review the scope, rights, price and terms shown in your quote or product before accepting a commitment.</PageIntro>
      <article className="container-x section-space space-y-8 legal-content">
        <section id="privacy" className="legal-section"><h2 className="display-md">Your information</h2><p>The studio saves submitted contact details, project briefs and booking requests to respond to you. Signed-in workspaces also store account, project, file and transaction records needed for the service. Access depends on your account and organisation permissions; a public signup does not grant client or founder access.</p><p className="mt-3">Account and transactional messages use the configured authentication and email services. Private project files and payment evidence are available through authorised account access. For questions about your information, use Support in Client Space or <Link to="/book" className="underline">contact the studio</Link>.</p></section>
        <section id="terms" className="legal-section"><h2 className="display-md">Service terms</h2><p>A booking request records your preferred time. It still needs studio confirmation. For paid projects, scope, revision limits, delivery, hosting and renewal terms will be set out in a written quote.</p></section>
        <section id="templates" className="legal-section"><h2 className="display-md">Payments and template access</h2><p>Checkout shows the current invoice and configured merchant payment instructions. Submitted references and screenshots are evidence for review; they do not confirm payment. Access is granted after independent reconciliation against the merchant bank record.</p><p className="mt-3">A template pack becomes available for checkout only after delivery assets and sale terms are reviewed. Review its current licence, Canva requirements and terms on the product and invoice. Eligible purchased assets are retrieved from My Library after sign-in. Questions about a payment, cancellation or refund should be raised with the studio against the relevant invoice.</p></section>
        <section className="legal-section"><h2 className="display-md">Before a commitment</h2><p>This page describes how the application operates. The specific written quote, product licence and accepted commercial terms should be reviewed for your project or purchase. The studio's final privacy, retention, refund and service policies require owner approval before public launch.</p></section>
      </article>
    </>
  );
}
