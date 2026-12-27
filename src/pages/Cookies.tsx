import { LegalLayout, PolicySection, PolicyTable } from '@/components/layout/legal-layout';

export const Cookies = () => (
  <LegalLayout title="Cookie & Storage Policy">
    <p>
      BudgetBuddy does not use cookies for tracking, and we do not run analytics or advertising. It does store a small
      amount of data in your browser that is strictly necessary for signing in, remembering your theme, working offline
      and keeping the app reliable. Because all of it is strictly necessary or a preference you chose, we show a short
      notice instead of an Accept/Reject banner.
    </p>

    <PolicySection title="Cookies">
      <p>
        The app sets no HTTP cookies. Sign-in uses a token kept in your browser's local storage (listed below) rather than a
        cookie.
      </p>
    </PolicySection>

    <PolicySection title="Local storage, IndexedDB and cache">
      <PolicyTable
        head={['Name', 'Type', 'Purpose', 'Lifetime']}
        rows={[
          ['pocketbase_auth', 'localStorage', 'PocketBase SDK sign-in record and token so you stay signed in', 'Until logout or browser storage is cleared'],
          ['bb_session', 'localStorage', 'Cached user and token used to restore your session offline', 'Until logout or browser storage is cleared'],
          ['budgetbuddy-theme', 'localStorage', 'Remembers light / dark / system preference', 'Until you change it or clear site data'],
          ['bb_storage_notice_dismissed', 'localStorage', 'Remembers that you dismissed the storage notice', 'Until you clear site data'],
          ['bb_pending_consent', 'localStorage', 'Holds a Terms acceptance made while offline until it can be saved to the server', 'Until saved to the server or cleared on logout/deletion'],
          ['budgetbuddy → outbox', 'IndexedDB', 'Queue of transactions, budgets, goals and other changes made offline', 'Until synced or cleared on logout/deletion'],
          ['budgetbuddy → idMap', 'IndexedDB', 'Maps temporary offline record ids to server ids', 'Until cleared on logout/deletion'],
          ['pocketbase-api', 'Cache Storage', 'Recent PocketBase API responses served when the network is slow or offline', 'Up to 24 hours, max 200 responses; cleared on logout and account deletion'],
          ['currency-rates', 'Cache Storage', 'Recent exchange-rate responses from Frankfurter', 'Up to 24 hours, max 50 responses'],
          ['Workbox precache', 'Cache Storage', 'App shell, scripts, styles, fonts and icons so the app opens offline', 'Until the app updates or you clear site data'],
        ]}
      />
    </PolicySection>

    <PolicySection title="What is not stored or collected">
      <ul className="list-disc space-y-2 pl-5">
        <li>No advertising, analytics, social media or tracking pixels.</li>
        <li>No data brokers or selling of data.</li>
        <li>No third-party cookies. Currency rates are requested from Frankfurter with only currency codes; web fonts are served from this site.</li>
      </ul>
    </PolicySection>

    <PolicySection title="Your choices">
      <p>
        You can clear local storage, IndexedDB and cached site data in your browser settings at any time. Signing out
        clears your session, offline queue and API cache. Clearing everything will sign you out and remove unsynced offline
        changes, so sync before you clear. Account deletion clears all of it for this app. If we ever add non-essential
        storage or tracking, we will ask for opt-in consent first with equally prominent Accept and Reject choices and let
        you change your mind later.
      </p>
    </PolicySection>

    <PolicySection title="Contact">
      <p>Questions about this policy can be sent using the contact details in the footer of this page.</p>
    </PolicySection>
  </LegalLayout>
);
