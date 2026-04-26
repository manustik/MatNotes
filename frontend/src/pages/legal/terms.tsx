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

export default function TermsPage() {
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
        <h1 className="mb-2 text-2xl font-bold text-white">{t('legal.terms')}</h1>
        <p className="mb-8 text-xs text-white/30">Last updated: April 2026</p>

        <div className="space-y-4">
          <Section title="1. Acceptance of Terms">
            <p>
              By accessing or using MatNotes ("the Service"), you agree to be bound by these Terms of Service ("Terms"). If you do not agree to these Terms, you may not use the Service. These Terms constitute a legally binding agreement between you and Alex Rivera ("the Operator"), the individual developer and operator of MatNotes.
            </p>
          </Section>

          <Section title="2. Description of Service">
            <p>
              MatNotes is a Brazilian Jiu-Jitsu (BJJ) training journal application that allows users to log training sessions, track techniques, record sparring rounds, monitor weight, manage competition records, and receive AI-powered coaching insights. The Service is available as a web application at matnotes.manustik.com.
            </p>
          </Section>

          <Section title="3. User Accounts">
            <p>
              To use MatNotes, you must create an account by providing a valid email address and password. You are responsible for maintaining the confidentiality of your account credentials and for all activities that occur under your account. You must be at least 16 years of age to create an account.
            </p>
            <p>
              You agree to provide accurate and complete information when creating your account and to update your information as necessary to keep it accurate and current.
            </p>
          </Section>

          <Section title="4. Subscription and Payments">
            <p>
              MatNotes offers a free tier and a paid "Pro" tier priced at 4.99 EUR per month. The Pro tier includes unlimited AI coaching, enhanced photo uploads, daily training suggestions, and other premium features.
            </p>
            <p>
              New users may be eligible for a 3-day free trial of the Pro tier. At the end of the trial period, you will need to subscribe to continue accessing Pro features.
            </p>
            <p>
              All payments are processed securely through Stripe. By subscribing, you authorize recurring monthly charges to your payment method. Prices may change with reasonable notice.
            </p>
          </Section>

          <Section title="5. Cancellation and Refunds">
            <p>
              You may cancel your Pro subscription at any time through your profile settings or the Stripe customer portal. Upon cancellation, your Pro access remains active until the end of the current billing period. After that, your account will revert to the free tier.
            </p>
            <p>
              Refunds are handled on a case-by-case basis. If you believe you are entitled to a refund, please contact support@mymatnotes.com.
            </p>
          </Section>

          <Section title="6. User Content">
            <p>
              You retain full ownership of all content you create within MatNotes, including training sessions, notes, photos, sparring records, competition data, and any other information you input ("User Content").
            </p>
            <p>
              By using the Service, you grant the Operator a limited, non-exclusive license to process your User Content solely for the purpose of providing and improving the Service (e.g., generating AI insights from your training data). Your content is never shared with third parties for marketing or advertising purposes.
            </p>
          </Section>

          <Section title="7. AI Features Disclaimer">
            <p>
              MatNotes includes AI-powered features that analyze your training data and provide coaching suggestions, technique recommendations, and performance insights. These AI features are powered by third-party AI models (Google Gemini via OpenRouter).
            </p>
            <p>
              <strong className="text-white/80">Important:</strong> AI-generated advice is for informational and educational purposes only. It is not a substitute for professional coaching, medical advice, or instruction from a qualified BJJ instructor. Always consult with your coach or a medical professional before making changes to your training regimen.
            </p>
            <p>
              The Operator is not responsible for any injury, loss, or damage that may result from following AI-generated recommendations. You train at your own risk and should always prioritize safety and listen to your body.
            </p>
          </Section>

          <Section title="8. Prohibited Use">
            <p>You agree not to:</p>
            <ul className="ml-4 list-disc space-y-1">
              <li>Use the Service for any unlawful purpose or in violation of any applicable laws</li>
              <li>Attempt to gain unauthorized access to the Service or its systems</li>
              <li>Interfere with or disrupt the Service or servers connected to the Service</li>
              <li>Upload malicious content, viruses, or harmful code</li>
              <li>Use automated tools to scrape, crawl, or extract data from the Service</li>
              <li>Impersonate another person or misrepresent your identity</li>
              <li>Share your account credentials with others or allow others to access your account</li>
            </ul>
          </Section>

          <Section title="9. Limitation of Liability">
            <p>
              To the maximum extent permitted by applicable law, the Operator shall not be liable for any indirect, incidental, special, consequential, or punitive damages, including but not limited to loss of data, loss of profits, or personal injury, arising out of or related to your use of the Service.
            </p>
            <p>
              The Service is provided "as is" and "as available" without warranties of any kind, whether express or implied, including but not limited to implied warranties of merchantability, fitness for a particular purpose, and non-infringement.
            </p>
            <p>
              The Operator's total liability to you for any claims arising from or related to the Service shall not exceed the amount you paid to the Operator in the twelve (12) months preceding the claim.
            </p>
          </Section>

          <Section title="10. Account Termination">
            <p>
              The Operator reserves the right to suspend or terminate your account at any time if you violate these Terms or engage in conduct that the Operator reasonably determines to be harmful to the Service or other users. In the event of termination, you will be able to request an export of your data.
            </p>
            <p>
              You may delete your account at any time by contacting support@mymatnotes.com. Upon deletion, all your User Content will be permanently removed from the Service.
            </p>
          </Section>

          <Section title="11. Modifications to Terms">
            <p>
              The Operator reserves the right to modify these Terms at any time. If material changes are made, you will be notified via email or through the Service. Your continued use of the Service after such modifications constitutes your acceptance of the updated Terms.
            </p>
          </Section>

          <Section title="12. Governing Law">
            <p>
              These Terms shall be governed by and construed in accordance with the laws of the European Union and the applicable national law of the Operator's jurisdiction. Any disputes arising from these Terms shall be resolved through good-faith negotiation, and if necessary, through the competent courts.
            </p>
          </Section>

          <Section title="13. Contact">
            <p>
              If you have any questions about these Terms, please contact:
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
