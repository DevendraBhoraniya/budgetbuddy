import { LegalLayout, PolicySection, PolicyTable } from '@/components/layout/legal-layout';

export const Licenses = () => (
  <LegalLayout title="Third-Party Licenses" templateNote={false}>
    <p>
      BudgetBuddy is released under the <strong className="text-foreground">MIT License</strong> (© 2026 Devendra
      Bhoraniya). This page summarises the third-party fonts, icons, images and software it uses. The full
      list, with version numbers and where each licence text lives, is in{' '}
      <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-body-sm text-foreground">docs/THIRD_PARTY_LICENSES.md</code>{' '}
      in the repository.
    </p>

    <PolicySection title="Web fonts (SIL Open Font License 1.1)">
      <p>
        Plus Jakarta Sans, Inter and JetBrains Mono are self-hosted from this site (no Google Fonts requests).
        Licence texts are in <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-body-sm text-foreground">public/fonts/licenses/</code>.
      </p>
    </PolicySection>

    <PolicySection title="Icons, images and backend">
      <PolicyTable
        head={['Asset', 'Licence']}
        rows={[
          ['lucide-react icons', 'ISC'],
          ['App icons, favicon and OG image', 'Self-made for this project'],
          ['PocketBase (backend)', 'MIT'],
        ]}
      />
    </PolicySection>

    <PolicySection title="Production dependencies">
      <PolicyTable
        head={['Package', 'Licence']}
        rows={[
          ['react, react-dom', 'MIT'],
          ['@tanstack/react-query', 'MIT'],
          ['@radix-ui/* (dialog, dropdown-menu, select, separator, switch)', 'MIT'],
          ['react-hook-form, @hookform/resolvers, zod', 'MIT'],
          ['recharts', 'MIT'],
          ['sonner', 'MIT'],
          ['idb', 'ISC'],
          ['clsx, tailwind-merge', 'MIT'],
          ['class-variance-authority', 'Apache-2.0'],
          ['pdfmake (bundles Roboto, Apache-2.0)', 'MIT'],
          ['pocketbase (JS SDK)', 'MIT'],
          ['xlsx (SheetJS CE) 0.18.5', 'Apache-2.0'],
        ]}
      />
      <p>
        <strong className="text-foreground">Note on xlsx:</strong> 0.18.5 is the last version published to the public
        npm registry; SheetJS ships newer releases from its own CDN. The 0.18.5 release has known Prototype
        Pollution and ReDoS advisories. It is used only for client-side Excel export and is flagged as a
        maintenance item to upgrade or replace.
      </p>
    </PolicySection>

    <PolicySection title="Development tools (not shipped)">
      <p>
        Build and test tooling — TypeScript, Vite, Vitest, Tailwind CSS, Playwright (Apache-2.0) and
        axe-core/playwright (MPL-2.0) — is not included in the production bundle. All licences used are
        permissive and compatible with the project's MIT licence; no copyleft code is distributed.
      </p>
    </PolicySection>
  </LegalLayout>
);
