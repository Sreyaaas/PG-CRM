import { Link } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import { Button } from '@/components/ui/button'

export function PrivacyPolicyPage() {
  return (
    <div className="min-h-dvh bg-page text-ink">
      <header className="sticky top-0 z-30 border-b border-line bg-page/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-4xl items-center justify-between gap-4 px-4 sm:px-6">
          <Link to="/" className="flex items-center gap-2.5">
            <img src="/favicon.svg" alt="Nivas OS" className="size-8 rounded-lg shadow-xs" />
            <span className="text-[17px] font-bold tracking-[-0.02em] text-ink">Nivas OS</span>
          </Link>
          <Button asChild variant="ghost" size="sm">
            <Link to="/">
              <ArrowLeft className="mr-1.5 size-4" />
              Back to home
            </Link>
          </Button>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-4 py-10 sm:px-6 sm:py-14">
        <div className="mb-8 border-b border-line pb-6">
          <p className="text-[12.5px] font-semibold uppercase tracking-wide text-brand-ink">
            Legal &amp; Compliance
          </p>
          <h1 className="mt-1 text-[30px] font-bold tracking-[-0.02em] text-ink sm:text-[36px]">
            Privacy Policy
          </h1>
          <p className="mt-2 text-[14px] text-muted">
            Effective Date: 29 November 2026 · Compliant with the Digital Personal Data Protection Act, 2023 (DPDP Act) &amp; Information Technology Act, 2000 (India)
          </p>
        </div>

        <div className="space-y-8 text-[15px] leading-relaxed text-ink/90">
          <section className="space-y-2">
            <h2 className="text-[18px] font-semibold text-ink">1. Scope &amp; Roles under the DPDP Act, 2023</h2>
            <p className="text-muted">
              Nivas OS provides property and operations software for Paying Guest (PG) accommodations, hostels, and co-living spaces in India.
              Under the <strong>Digital Personal Data Protection Act, 2023 (DPDP Act)</strong>:
            </p>
            <ul className="list-disc space-y-1.5 pl-5 text-muted">
              <li>
                <strong>PG / Hostel Owners</strong> act as the <em>Data Fiduciary</em> for their residents&apos; personal data, determining the purpose and means of processing.
              </li>
              <li>
                <strong>Nivas OS</strong> acts as a <em>Data Processor</em>, processing personal data strictly on behalf of and under the instructions of the respective PG/Hostel Owner.
              </li>
            </ul>
          </section>

          <section className="space-y-2">
            <h2 className="text-[18px] font-semibold text-ink">2. Personal Data We Collect</h2>
            <p className="text-muted">We collect only the minimum data necessary to operate PG &amp; hostel workflows:</p>
            <ul className="list-disc space-y-1.5 pl-5 text-muted">
              <li><strong>Owner &amp; Caretaker Accounts:</strong> Full name, phone number, role, and encrypted authentication credentials.</li>
              <li><strong>Resident Onboarding &amp; KYC:</strong> Full name, phone number, emergency contact, stay dates, bed assignment, and government ID / police verification documents uploaded via the property&apos;s QR join form.</li>
              <li><strong>Financial &amp; Rent Records:</strong> Rent invoices, security deposits, UPI/cash payment logs, UTR references, and exit settlement calculations.</li>
            </ul>
          </section>

          <section className="space-y-2">
            <h2 className="text-[18px] font-semibold text-ink">3. Purpose Limitation &amp; Lawful Basis</h2>
            <p className="text-muted">
              Personal data is processed strictly for specified, explicit, and legitimate purposes: managing bed occupancy, generating rent receipts, verifying resident identity for local police verification mandates, reconciling payments, and calculating exit settlements. We do <strong>not</strong> sell, rent, or use resident or owner data for third-party advertising.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-[18px] font-semibold text-ink">4. Security Safeguards (IT Act &amp; DPDP Act)</h2>
            <p className="text-muted">
              In accordance with Section 8(5) of the DPDP Act, 2023 and the Information Technology (Reasonable Security Practices and Procedures and Sensitive Personal Data or Information) Rules, 2011:
            </p>
            <ul className="list-disc space-y-1.5 pl-5 text-muted">
              <li>All data is encrypted in transit (HTTPS/TLS) and at rest.</li>
              <li>Strict multi-tenant isolation is enforced at the database layer using PostgreSQL Row-Level Security (RLS) so one PG organization can never access another&apos;s records.</li>
              <li>Public QR join and receipt links never expose phone numbers, KYC documents, or other residents&apos; data.</li>
            </ul>
          </section>

          <section className="space-y-2">
            <h2 className="text-[18px] font-semibold text-ink">5. Rights of Data Principals (Residents &amp; Users)</h2>
            <p className="text-muted">Under the DPDP Act, 2023, you have the right to:</p>
            <ul className="list-disc space-y-1.5 pl-5 text-muted">
              <li><strong>Access &amp; Summary:</strong> Request a summary of your personal data processed on Nivas OS.</li>
              <li><strong>Correction &amp; Updating:</strong> Request correction of inaccurate or incomplete personal details.</li>
              <li><strong>Erasure:</strong> Request deletion of personal data once your stay has concluded and all financial/statutory obligations are settled, subject to applicable Indian retention laws.</li>
              <li><strong>Grievance Redressal:</strong> Raise a complaint with your PG Owner (Data Fiduciary) or our Grievance Officer.</li>
            </ul>
          </section>

          <section className="space-y-2">
            <h2 className="text-[18px] font-semibold text-ink">6. Grievance Officer</h2>
            <p className="text-muted">
              In accordance with the Information Technology Act, 2000 and DPDP Act, 2023, any privacy-related grievances or data requests may be directed to the Grievance Officer at{' '}
              <a href="mailto:privacy@nivasos.in" className="font-medium text-brand-ink underline underline-offset-2">
                privacy@nivasos.in
              </a>
              . We acknowledge all grievances within 24 hours and resolve them within 15 days.
            </p>
          </section>
        </div>
      </main>
    </div>
  )
}
