import { legalConfig, legalEmailHref } from '@/config/legal';
import { InternalLink, LegalLayout, PolicySection, PolicyTable } from '@/components/layout/legal-layout';

const ContactEmail = () => {
  const href = legalEmailHref();
  return href ? (
    <a href={href} className="text-link underline-offset-4 hover:underline">{legalConfig.contactEmail}</a>
  ) : (
    <>{legalConfig.contactEmail}</>
  );
};

export const Privacy = () => (
  <LegalLayout title="Privacy Policy">
    <p>
      This Privacy Policy explains what personal data BudgetBuddy collects, why, where it is stored, how long it is kept and
      what choices you have. It is written to cover the core principles of the EU/UK GDPR and India's Digital Personal Data
      Protection Act, 2023 (DPDP Act). It is a template and not legal advice.
    </p>

    <PolicySection title="1. Who is responsible for your data">
      <p>
        BudgetBuddy is operated by <strong className="text-foreground">{legalConfig.operatorName}</strong>, {legalConfig.address},{' '}
        {legalConfig.country} (the "operator", "we", "us"). For privacy requests, contact <ContactEmail />. For complaints
        under the DPDP Act, the grievance contact is {legalConfig.grievanceContact}.
      </p>
      <p>
        If someone else runs a copy of BudgetBuddy and you use that copy, the person or organisation running it is the
        operator for your data and is responsible for these notices.
      </p>
    </PolicySection>

    <PolicySection title="2. What we collect and why">
      <ul className="list-disc space-y-2 pl-5">
        <li>
          <strong className="text-foreground">Account data:</strong> email address (sign-in and account notices), full name
          (shown in the app), password (stored only as a one-way hash by PocketBase; we never see it), preferred currency
          (display setting), optional profile photo (shown in the app), role and active status (access control), account
          timestamps, and your Terms acceptance version, acceptance time and 18+ confirmation. This is needed to create and
          secure your account.
        </li>
        <li>
          <strong className="text-foreground">Financial records you enter:</strong> transactions (amount, income/expense
          type, currency, category, payment method, optional note, date and recurring settings), categories, budgets,
          savings goals and bill reminders. This data is used only to provide the ledger features and calculations you see.
          We do not use it for advertising or profiling.
        </li>
        <li>
          <strong className="text-foreground">Data on your device:</strong> an offline queue, a local session token, your
          theme choice and cached responses so the app works offline. See the{' '}
          <InternalLink href="/cookies">Cookie &amp; Storage Policy</InternalLink> for the exact keys and lifetimes.
        </li>
        <li>
          <strong className="text-foreground">Server logs:</strong> standard request information (time, URL, method,
          status). IP address and account id logging are turned off, and logs are kept for 7 days to keep the service secure
          and troubleshoot failures.
        </li>
        <li>
          <strong className="text-foreground">Backups:</strong> an encrypted copy of the database is made hourly and kept as
          the newest 48 releases (about 48 hours).
        </li>
      </ul>
      <p>We do not collect payment details, contacts, location, advertising identifiers or analytics.</p>
    </PolicySection>

    <PolicySection title="3. Legal basis">
      <p>
        We process account and financial data to perform our contract with you (providing the service you asked for). We
        rely on legitimate interests to keep the service secure, prevent abuse, fix errors and maintain backups, and on
        legal obligations where the law requires us to keep or disclose something. Where consent is the right basis (for
        example, if a feature is added that asks for it), we will ask for it separately, and you can withdraw it at any
        time without affecting earlier processing.
      </p>
    </PolicySection>

    <PolicySection title="4. Where data is stored and who receives it">
      <PolicyTable
        head={['Recipient', 'What it receives', 'Why']}
        rows={[
          ['Render (PocketBase backend)', 'All account and financial data; backups during restore', 'Hosts the backend database and API'],
          ['Cloudflare Pages or Netlify (frontend host)', 'Standard request data such as IP address and browser user agent', 'Serves the static app files'],
          ['GitHub (Actions and a private backup repository)', 'Encrypted database backups; a plaintext backup briefly on the backup runner, deleted right after encryption', 'Hourly encrypted backups'],
          ['Frankfurter (api.frankfurter.app)', 'Only currency codes such as USD or INR', 'Exchange rates for multi-currency display'],
        ]}
      />
      <p>
        Web fonts are served from this site; no font or advertising third parties are contacted. We do not sell your data
        and do not share it with data brokers, advertisers or analytics providers.
      </p>
      <p>
        <strong className="text-foreground">Important honesty note:</strong> the app's admin role can manage user accounts
        (for example, reset a password or deactivate an account) but the server rules block admins from listing, viewing,
        changing or exporting another user's transactions, budgets, goals or bills through the app API. However, the
        operator — and anyone who has PocketBase superuser access, server access, or the backup passphrase — technically
        can access the database and backups. In other words, the app protects your records from other users and app admins,
        not from the person running the server. If you need protection from the operator too, run your own copy.
      </p>
      <p>
        The hosting providers and GitHub may process data in countries other than yours. Where required, we rely on their
        standard contractual safeguards. By using the hosted service you understand that your data is stored and backed up
        this way.
      </p>
    </PolicySection>

    <PolicySection title="5. How long we keep data">
      <ul className="list-disc space-y-2 pl-5">
        <li>Active account and financial data: until you delete your account or ask us to delete it.</li>
        <li>Deleted records: kept for about one minute as an undo grace period, then permanently removed on the server. Recurring-transaction placeholders are removed when the parent transaction is removed.</li>
        <li>Server logs: 7 days.</li>
        <li>Backups: newest 48 hourly releases (about 48 hours). A deleted account can remain in backups for up to 48 hours until those releases age out.</li>
        <li>Data on your device: cleared on logout (offline queue, session and cached API responses); the app shell cache and theme choice stay until you clear site data. Account deletion clears everything stored for the app.</li>
      </ul>
    </PolicySection>

    <PolicySection title="6. Security">
      <p>We use reasonable technical and organisational measures, including:</p>
      <ul className="list-disc space-y-2 pl-5">
        <li>TLS/HTTPS for data in transit.</li>
        <li>Password hashing with PocketBase's built-in bcrypt-based auth; passwords are never stored in plain text.</li>
        <li>Owner-only database rules for financial collections, so one user's records cannot be read or changed through the API by another user or by the app admin role.</li>
        <li>Server-side guards that stop non-superusers from changing their role or active status, and that cut off deactivated accounts (including existing tokens).</li>
        <li>Rate limits on authentication and API requests.</li>
        <li>Encrypted backups (AES-256 with PBKDF2 and a passphrase held outside the repository).</li>
      </ul>
      <p>
        No method of transmission or storage is completely secure, and BudgetBuddy is a small hobby-scale service. The
        documented free hosting setup has an ephemeral disk with hourly backups, so up to about one hour of recent data can
        be lost on a restart or crash. Keep your own exports from the Backup page. Do not store data you are not willing to
        trust to the operator and hosts listed above.
      </p>
    </PolicySection>

    <PolicySection title="7. Your rights">
      <ul className="list-disc space-y-2 pl-5">
        <li><strong className="text-foreground">Access and portability:</strong> download your financial data as JSON from the <InternalLink href="/backup">Backup page</InternalLink> or as CSV, Excel or PDF from the <InternalLink href="/export">Export page</InternalLink>. For a copy of account details we hold, email <ContactEmail />.</li>
        <li><strong className="text-foreground">Correction:</strong> update your name, email, currency, photo and password in <InternalLink href="/settings">Settings</InternalLink>, or ask us.</li>
        <li><strong className="text-foreground">Deletion:</strong> use Settings → Delete account and all data. It permanently deletes your account and all your financial records on the server (including soft-deleted leftovers), and clears the local data on that device. If you cannot sign in, email <ContactEmail /> from your registered email address and we will handle it manually. Backups can retain deleted data for up to 48 hours as described above.</li>
        <li><strong className="text-foreground">Withdraw consent:</strong> stop using the service or delete your account. Withdrawal does not affect processing that was lawful before it.</li>
        <li><strong className="text-foreground">Complaint:</strong> contact the grievance contact above first. You may also complain to your data-protection authority (for example, your EU/UK supervisory authority or the Data Protection Board of India under the DPDP Act).</li>
      </ul>
      <p>We will not deny service or charge you differently for exercising your privacy rights. We aim to respond within the time required by applicable law (generally one month under GDPR, or as required under the DPDP Act).</p>
    </PolicySection>

    <PolicySection title="8. Children">
      <p>
        BudgetBuddy is for people aged 18 and over and is not directed to children. We do not knowingly collect personal
        data from children. If you believe a child has created an account, contact <ContactEmail /> and we will delete it.
      </p>
    </PolicySection>

    <PolicySection title="9. Changes to this policy">
      <p>
        We may update this policy. The version and last-updated date are shown at the top. If a change is material, the app
        will ask you to accept the new version on your next sign-in. Continuing to use the service after an update means you
        accept the updated policy.
      </p>
    </PolicySection>

    <PolicySection title="10. Contact">
      <p>
        Operator: {legalConfig.operatorName}, {legalConfig.address}, {legalConfig.country}. Email: <ContactEmail />.
        Grievance contact: {legalConfig.grievanceContact}.
      </p>
    </PolicySection>
  </LegalLayout>
);
