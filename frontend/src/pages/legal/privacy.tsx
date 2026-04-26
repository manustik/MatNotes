import { useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { ArrowLeft } from 'lucide-react'
import { useTranslation } from '@/lib/i18n'

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="rounded-[14px] border border-white/[0.06] bg-white/[0.03] p-5">
      <h2 className="mb-3 text-base font-semibold text-white">{title}</h2>
      <div className="space-y-2 text-sm leading-relaxed text-white/60">{children}</div>
    </div>
  )
}

export default function PrivacyPage() {
  const navigate = useNavigate()
  const { t } = useTranslation()

  return (
    <div className="min-h-dvh bg-[#080B12] px-5 pb-24 pt-6">
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        className="mx-auto max-w-lg"
      >
        {/* Back */}
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="mb-6 flex items-center gap-1.5 text-sm text-white/40 transition-colors hover:text-white/60"
        >
          <ArrowLeft className="size-4" />
          {t('common.back')}
        </button>

        {/* Title */}
        <h1 className="mb-2 text-2xl font-bold text-white">{t('legal.privacy')}</h1>
        <p className="mb-8 text-xs text-white/30">Last updated: April 2026</p>

        <div className="space-y-4">
          <Section title="1. Data Controller">
            <p>
              The data controller responsible for your personal data is:
            </p>
            <p>
              Alex Rivera<br />
              Email: support@mymatnotes.com<br />
              Website: matnotes.manustik.com
            </p>
            <p>
              For any questions or requests regarding your personal data, you may contact the data controller directly at the email address above.
            </p>
          </Section>

          <Section title="2. Data We Collect">
            <p>We collect the following categories of personal data:</p>
            <p><strong className="text-white/80">Account Data:</strong> Email address, display name, and authentication credentials (password is hashed and never stored in plain text).</p>
            <p><strong className="text-white/80">Profile Data:</strong> Belt rank, belt degrees/stripes, training preferences (gi/no-gi), weekly training goals, preferred language, and profile photo.</p>
            <p><strong className="text-white/80">Training Data:</strong> Session logs including date, duration, session type, categories trained, techniques practiced, notes, session ratings, and photos uploaded to sessions.</p>
            <p><strong className="text-white/80">Sparring Data:</strong> Sparring round records including partner names, results, submissions, and round notes.</p>
            <p><strong className="text-white/80">Health Data:</strong> Weight entries (weight value, date, and optional notes). This data is considered special category data under GDPR and is processed only with your explicit consent.</p>
            <p><strong className="text-white/80">Competition Data:</strong> Competition records including event names, dates, locations, weight classes, match results, and opponent information.</p>
            <p><strong className="text-white/80">Game Plan Data:</strong> Your custom game plans and associated technique mappings.</p>
            <p><strong className="text-white/80">Payment Data:</strong> Subscription status and billing information. Payment details (card numbers, etc.) are processed and stored exclusively by Stripe; we never have access to your full payment information.</p>
            <p><strong className="text-white/80">Usage Data:</strong> Basic usage patterns necessary for providing the service (e.g., subscription status, feature usage for AI rate limiting).</p>
          </Section>

          <Section title="3. Purpose of Data Collection">
            <p>Your personal data is collected and processed for the following purposes:</p>
            <ul className="ml-4 list-disc space-y-1">
              <li><strong className="text-white/80">Service delivery:</strong> To provide the core functionality of MatNotes, including session logging, statistics, and progress tracking.</li>
              <li><strong className="text-white/80">AI analysis:</strong> To generate personalized coaching insights, training recommendations, weekly summaries, and technique suggestions based on your training data.</li>
              <li><strong className="text-white/80">Statistics and visualization:</strong> To calculate and display your training statistics, trends, heatmaps, and progress metrics.</li>
              <li><strong className="text-white/80">Account management:</strong> To authenticate your identity, manage your subscription, and communicate with you about your account.</li>
              <li><strong className="text-white/80">Service improvement:</strong> To understand how the Service is used and to improve its functionality.</li>
            </ul>
          </Section>

          <Section title="4. Legal Basis for Processing">
            <p>We process your personal data on the following legal bases under the GDPR:</p>
            <ul className="ml-4 list-disc space-y-1">
              <li><strong className="text-white/80">Contract performance (Art. 6(1)(b) GDPR):</strong> Processing necessary for the performance of the service contract, including account management, session logging, statistics, and subscription management.</li>
              <li><strong className="text-white/80">Consent (Art. 6(1)(a) GDPR):</strong> For processing health-related data (weight tracking) and for AI analysis of your training data. You may withdraw your consent at any time.</li>
              <li><strong className="text-white/80">Legitimate interest (Art. 6(1)(f) GDPR):</strong> For service improvement and security purposes.</li>
            </ul>
          </Section>

          <Section title="5. Data Storage and Third-Party Services">
            <p>Your data is processed and stored using the following services:</p>
            <p>
              <strong className="text-white/80">Supabase (EU - Germany):</strong> Your account data, training sessions, profile information, and all user-generated content are stored on Supabase servers located in the European Union (Frankfurt, Germany). Supabase provides the database, authentication, and file storage infrastructure.
            </p>
            <p>
              <strong className="text-white/80">Stripe (Payment processing):</strong> Subscription and payment processing is handled by Stripe, Inc. Stripe processes your payment information in accordance with their own privacy policy and PCI-DSS compliance standards. We only store your Stripe customer ID and subscription status; we never have access to your payment card details. Stripe may transfer data to the United States under appropriate safeguards (Standard Contractual Clauses).
            </p>
            <p>
              <strong className="text-white/80">OpenRouter / Google Gemini (AI processing):</strong> When you use AI features (coaching insights, weekly summaries, training analysis), a subset of your training data is sent to AI models (Google Gemini) via OpenRouter for processing. This data is sent only when you actively request an AI analysis and is used solely to generate your response. The data is not stored by OpenRouter or Google for model training purposes. AI processing may involve data transfer outside the EU.
            </p>
          </Section>

          <Section title="6. Data Retention">
            <p>
              Your personal data is retained for as long as your account is active. When you delete your account, all associated personal data is permanently deleted from our systems, including training sessions, profile data, photos, weight entries, competition records, and game plans.
            </p>
            <p>
              Payment records may be retained for the period required by applicable tax and accounting laws, even after account deletion.
            </p>
          </Section>

          <Section title="7. Your Rights (GDPR)">
            <p>Under the General Data Protection Regulation, you have the following rights:</p>
            <ul className="ml-4 list-disc space-y-1">
              <li><strong className="text-white/80">Right of access (Art. 15):</strong> You have the right to request a copy of all personal data we hold about you.</li>
              <li><strong className="text-white/80">Right to rectification (Art. 16):</strong> You have the right to request correction of inaccurate personal data.</li>
              <li><strong className="text-white/80">Right to erasure (Art. 17):</strong> You have the right to request deletion of your personal data ("right to be forgotten").</li>
              <li><strong className="text-white/80">Right to data portability (Art. 20):</strong> You have the right to receive your personal data in a structured, commonly used, machine-readable format.</li>
              <li><strong className="text-white/80">Right to restriction (Art. 18):</strong> You have the right to request restriction of processing of your personal data.</li>
              <li><strong className="text-white/80">Right to object (Art. 21):</strong> You have the right to object to processing of your personal data based on legitimate interest.</li>
              <li><strong className="text-white/80">Right to withdraw consent:</strong> Where processing is based on consent, you may withdraw that consent at any time without affecting the lawfulness of processing carried out prior to withdrawal.</li>
            </ul>
            <p>
              To exercise any of these rights, please contact support@mymatnotes.com. We will respond to your request within 30 days.
            </p>
            <p>
              You also have the right to lodge a complaint with a supervisory authority if you believe your data protection rights have been violated.
            </p>
          </Section>

          <Section title="8. Cookies and Local Storage">
            <p>
              MatNotes uses only essential cookies and local storage required for the Service to function. Specifically:
            </p>
            <ul className="ml-4 list-disc space-y-1">
              <li><strong className="text-white/80">Authentication session:</strong> A Supabase authentication token is stored in local storage to keep you signed in between visits.</li>
              <li><strong className="text-white/80">Language preference:</strong> Your selected language is stored locally for a consistent experience.</li>
            </ul>
            <p>
              We do not use analytics cookies, advertising cookies, or any third-party tracking cookies. No personal data is collected through cookies for marketing purposes.
            </p>
          </Section>

          <Section title="9. International Data Transfers">
            <p>
              Your primary data is stored within the European Union (Supabase, Frankfurt, Germany). However, some data transfers outside the EU may occur:
            </p>
            <ul className="ml-4 list-disc space-y-1">
              <li>Payment processing via Stripe may involve transfers to the United States, protected by Standard Contractual Clauses.</li>
              <li>AI processing via OpenRouter/Google Gemini may involve transfers outside the EU, limited to when you actively request AI features.</li>
            </ul>
            <p>
              Where data is transferred outside the EU/EEA, appropriate safeguards are in place as required by the GDPR.
            </p>
          </Section>

          <Section title="10. Data Security">
            <p>
              We implement appropriate technical and organizational measures to protect your personal data, including:
            </p>
            <ul className="ml-4 list-disc space-y-1">
              <li>Encryption of data in transit (HTTPS/TLS)</li>
              <li>Encrypted database storage</li>
              <li>Secure password hashing (never stored in plain text)</li>
              <li>Row-level security policies ensuring users can only access their own data</li>
              <li>Secure payment processing through PCI-DSS compliant Stripe</li>
            </ul>
          </Section>

          <Section title="11. Children's Privacy">
            <p>
              MatNotes is not intended for use by individuals under the age of 16. We do not knowingly collect personal data from children under 16. If you become aware that a child under 16 has provided us with personal data, please contact us at support@mymatnotes.com, and we will take steps to delete such data promptly.
            </p>
          </Section>

          <Section title="12. Changes to This Policy">
            <p>
              We may update this Privacy Policy from time to time. If material changes are made, you will be notified via email or through the Service. The "Last updated" date at the top of this policy indicates when the latest changes were made. Your continued use of the Service after any changes constitutes your acceptance of the updated policy.
            </p>
          </Section>

          <Section title="13. Contact">
            <p>
              If you have any questions, concerns, or requests regarding this Privacy Policy or your personal data, please contact:
            </p>
            <p>
              Alex Rivera<br />
              Email: support@mymatnotes.com<br />
              Website: matnotes.manustik.com
            </p>
          </Section>
        </div>
      </motion.div>
    </div>
  )
}
