import { legalConfig, legalEmailHref } from '@/config/legal';
import { InternalLink, LegalLayout, PolicySection } from '@/components/layout/legal-layout';

const ContactEmail = () => {
  const href = legalEmailHref();
  return href ? (
    <a href={href} className="text-link underline-offset-4 hover:underline">{legalConfig.contactEmail}</a>
  ) : (
    <>{legalConfig.contactEmail}</>
  );
};

export const Terms = () => (
  <LegalLayout title="Terms of Service">
    <p>
      These Terms are a plain-language template and not legal advice. They govern your use of BudgetBuddy, operated by{' '}
      <strong className="text-foreground">{legalConfig.operatorName}</strong>, {legalConfig.address}, {legalConfig.country}.
      By creating an account or using the service you agree to these Terms and to the{' '}
      <InternalLink href="/privacy">Privacy Policy</InternalLink> and{' '}
      <InternalLink href="/cookies">Cookie &amp; Storage Policy</InternalLink>. If you do not agree, do not use the service.
    </p>

    <PolicySection title="1. Who can use BudgetBuddy">
      <ul className="list-disc space-y-2 pl-5">
        <li>You must be at least 18 years old and legally able to enter into this agreement.</li>
        <li>Provide accurate account information and keep it up to date.</li>
        <li>Keep your password and device secure. You are responsible for activity under your account; tell us promptly at <ContactEmail /> if you think someone else has access.</li>
        <li>Do not create multiple accounts to abuse the service or evade a suspension.</li>
      </ul>
    </PolicySection>

    <PolicySection title="2. Acceptable use">
      <ul className="list-disc space-y-2 pl-5">
        <li>Do not break the law, commit fraud, harass anyone, or store illegal content, including illegal financial records.</li>
        <li>Do not try to access other users' accounts or data, probe or bypass access rules, or interfere with the security or availability of the service.</li>
        <li>Do not overload the service, scrape it at scale, or bypass the rate limits.</li>
        <li>Do not upload malware or use the service to send spam.</li>
        <li>Only enter financial data you are allowed to keep.</li>
      </ul>
      <p>We may suspend or remove content or accounts that violate these rules, or where required by law.</p>
    </PolicySection>

    <PolicySection title="3. Your data and its accuracy">
      <p>
        You keep ownership of the data you enter. You are responsible for its accuracy and completeness and for deciding
        what to record. Budget calculations, charts, converted totals and reminders depend entirely on what you enter and
        may be wrong if your entries or exchange rates are wrong. You are responsible for keeping your own copies: use the{' '}
        <InternalLink href="/backup">Backup</InternalLink> and <InternalLink href="/export">Export</InternalLink> pages
        regularly.
      </p>
    </PolicySection>

    <PolicySection title="4. No financial advice">
      <p>
        BudgetBuddy is a record-keeping and budgeting tool only. Nothing in the app is financial, investment, tax, legal or
        accounting advice. Exchange rates come from a third-party service (Frankfurter) and may be delayed or inaccurate.
        Check important figures with your bank or a qualified professional before relying on them.
      </p>
    </PolicySection>

    <PolicySection title="5. Availability and changes">
      <p>
        The service is provided on a best-effort, hobby-scale basis "as is" and "as available". We do not promise
        uninterrupted availability or an SLA. Free hosting can spin down, restart, run maintenance, change features, or be
        discontinued. Backups run hourly and the hosting disk is ephemeral, so up to about one hour of recent data can be
        lost on a restart or crash, and backups themselves may fail. Keep your own exports and do not use the hosted service
        as the only copy of important financial records.
      </p>
    </PolicySection>

    <PolicySection title="6. Free service, no payments, no refunds">
      <p>
        BudgetBuddy is currently free to use. There are no fees, subscriptions, in-app purchases, ads or hidden charges, and
        we do not process payments. Because you pay nothing, no refunds are due or offered. If paid features are ever
        introduced, we will update these Terms (including a clear refund policy) and ask for your agreement before charging
        you.
      </p>
    </PolicySection>

    <PolicySection title="7. Limitation of liability">
      <p>
        To the maximum extent permitted by law, the operator is not liable for any indirect, incidental, special or
        consequential loss, or for lost profits, lost data, or business interruption, even if warned of the possibility. To
        the maximum extent permitted by law, the operator's total liability for any claim relating to the service is limited
        to the greater of the amount you paid us in the 12 months before the claim (currently zero, because the service is
        free) and the minimum amount required by applicable law.
      </p>
      <p>
        Nothing in these Terms excludes or limits liability that cannot lawfully be excluded or limited, such as liability
        for death or personal injury caused by negligence, fraud, or your mandatory consumer rights under the law that
        applies to you.
      </p>
    </PolicySection>

    <PolicySection title="8. Termination">
      <p>
        You can stop using the service at any time and delete your account in Settings (or by emailing <ContactEmail />).
        We may suspend or close an account that breaks these Terms, creates a security risk, or where required by law. If
        yours is the last admin account, the app will not let you delete it yourself. After closure, data is deleted as
        described in the Privacy Policy, except that backups can keep it for up to 48 hours. Sections that by their nature
        should survive (data responsibility, no advice, liability limits, governing law) survive termination.
      </p>
    </PolicySection>

    <PolicySection title="9. Changes to these Terms">
      <p>
        We may update these Terms. The version and last-updated date appear at the top. For material changes, the app will
        ask you to accept the new version on your next sign-in. If you do not accept, stop using the service and delete your
        account.
      </p>
    </PolicySection>

    <PolicySection title="10. Governing law and disputes">
      <p>
        These Terms are governed by {legalConfig.governingLaw}. Before starting formal proceedings, please email{' '}
        <ContactEmail /> so we can try to resolve the issue informally. Nothing here prevents you from bringing a claim in
        a court where you have a mandatory right to do so.
      </p>
    </PolicySection>

    <PolicySection title="11. Contact">
      <p>
        Operator: {legalConfig.operatorName}, {legalConfig.address}, {legalConfig.country}. Email: <ContactEmail />.
      </p>
    </PolicySection>
  </LegalLayout>
);
