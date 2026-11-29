import { CONTACT_EMAIL, SITE_NAME } from '@/constants';

export default function PrivacyPage() {
  return (
    <article className="mx-auto max-w-3xl px-4 py-16 sm:px-6 sm:py-24">
      <h1 className="text-3xl font-bold text-warm-800 sm:text-4xl">
        Privacy Policy
      </h1>
      <p className="mt-2 text-sm text-warm-400">Last updated: April 7, 2026</p>

      <div className="mt-10 space-y-10 text-warm-600 leading-relaxed">
        {/* 1. Introduction */}
        <section>
          <h2 className="text-xl font-semibold text-warm-800">
            1. Introduction
          </h2>
          <p className="mt-3">
            {SITE_NAME} (&ldquo;we,&rdquo; &ldquo;our,&rdquo; or
            &ldquo;us&rdquo;) is a Chrome browser extension that captures
            user-selected screen regions, extracts text via optical character
            recognition (OCR), and translates it into a target language. This
            Privacy Policy explains what information we collect, how we use it,
            and the choices you have.
          </p>
        </section>

        {/* 2. Information We Collect */}
        <section>
          <h2 className="text-xl font-semibold text-warm-800">
            2. Information We Collect
          </h2>

          <h3 className="mt-4 font-semibold text-warm-800">
            2.1 Image Data You Select
          </h3>
          <p className="mt-2">
            When you select a region on a webpage, the extension captures a
            screenshot of only that region. This image data is sent to our
            server and forwarded to a third-party AI provider for OCR and
            translation processing. We do not retain image data after
            processing is complete.
          </p>

          <h3 className="mt-4 font-semibold text-warm-800">
            2.2 Account Data
          </h3>
          <p className="mt-2">
            If you create an account, we collect your email address and a
            securely hashed password. Account data is used for authentication,
            billing, and service management.
          </p>

          <h3 className="mt-4 font-semibold text-warm-800">
            2.3 Usage Data
          </h3>
          <p className="mt-2">
            We record basic usage metrics such as translation counts and
            timestamps to enforce usage limits, detect abuse, and improve the
            service. We do not track your browsing history, page content, or
            any data outside of the regions you explicitly select for
            translation.
          </p>

          <h3 className="mt-4 font-semibold text-warm-800">
            2.4 What We Do Not Collect
          </h3>
          <ul className="mt-2 list-disc space-y-1 pl-6">
            <li>Browsing history or page URLs</li>
            <li>Page content outside of selected regions</li>
            <li>Keystrokes, form inputs, or personal files</li>
            <li>Location data</li>
          </ul>
        </section>

        {/* 3. How We Use Your Information */}
        <section>
          <h2 className="text-xl font-semibold text-warm-800">
            3. How We Use Your Information
          </h2>
          <ul className="mt-3 list-disc space-y-1 pl-6">
            <li>
              Process OCR and translation requests you initiate
            </li>
            <li>Authenticate your identity and manage your account</li>
            <li>Process payments and manage subscriptions via Stripe</li>
            <li>Enforce usage limits and prevent abuse</li>
            <li>Improve service reliability and performance</li>
          </ul>
        </section>

        {/* 4. Data Storage */}
        <section>
          <h2 className="text-xl font-semibold text-warm-800">
            4. Data Storage
          </h2>

          <h3 className="mt-4 font-semibold text-warm-800">
            4.1 Local Storage
          </h3>
          <p className="mt-2">
            Translation history, settings, and preferences are stored locally
            in your browser profile using Chrome&apos;s{' '}
            <code className="rounded bg-amber-50 px-1 py-0.5 text-sm">
              chrome.storage.local
            </code>
            . This data never leaves your device unless you explicitly choose
            to sync it. You can clear local history at any time from the
            extension&apos;s settings, or disable history storage entirely.
          </p>

          <h3 className="mt-4 font-semibold text-warm-800">
            4.2 Server-Side Storage
          </h3>
          <p className="mt-2">
            Account information, billing records, and aggregated usage metrics
            are stored on our servers hosted on Cloudflare&apos;s
            infrastructure. We apply industry-standard encryption and access
            controls.
          </p>
        </section>

        {/* 5. Third-Party Services */}
        <section>
          <h2 className="text-xl font-semibold text-warm-800">
            5. Third-Party Services
          </h2>
          <ul className="mt-3 list-disc space-y-2 pl-6">
            <li>
              <strong>AI / OCR Provider</strong> &mdash; Selected image
              regions are sent to an OpenAI-compatible AI service for text
              extraction and translation. The provider processes the image
              data according to its own privacy policy and does not retain
              images after processing.
            </li>
            <li>
              <strong>Stripe</strong> &mdash; If you subscribe to a paid
              plan, payment information is handled directly by Stripe. We do
              not store your credit card details.
            </li>
            <li>
              <strong>Cloudflare</strong> &mdash; Our servers and website
              are hosted on Cloudflare&apos;s infrastructure. Cloudflare may
              process request metadata (IP addresses, headers) as part of
              its CDN and security services.
            </li>
          </ul>
        </section>

        {/* 6. Data Sharing */}
        <section>
          <h2 className="text-xl font-semibold text-warm-800">
            6. Data Sharing
          </h2>
          <p className="mt-3">
            We do not sell, rent, or trade your personal information to third
            parties. We share data only with the service providers listed above
            and only to the extent necessary to operate the service. We may
            also disclose data if required by law or to protect our legal
            rights.
          </p>
        </section>

        {/* 7. Data Retention */}
        <section>
          <h2 className="text-xl font-semibold text-warm-800">
            7. Data Retention
          </h2>
          <p className="mt-3">
            Local translation history is controlled entirely by you and can be
            deleted at any time. Server-side account data is retained for the
            lifetime of your account. If you delete your account, we will
            remove your personal data within 30 days, except where retention
            is required by law.
          </p>
        </section>

        {/* 8. User Rights */}
        <section>
          <h2 className="text-xl font-semibold text-warm-800">
            8. Your Rights
          </h2>
          <p className="mt-3">You have the right to:</p>
          <ul className="mt-2 list-disc space-y-1 pl-6">
            <li>Access the personal data we hold about you</li>
            <li>Request correction of inaccurate data</li>
            <li>Request deletion of your account and associated data</li>
            <li>Export your locally stored translation history</li>
            <li>Withdraw consent for data processing at any time</li>
          </ul>
          <p className="mt-2">
            To exercise any of these rights, contact us at{' '}
            <a
              href={`mailto:${CONTACT_EMAIL}`}
              className="text-amber-600 hover:text-amber-700 underline"
            >
              {CONTACT_EMAIL}
            </a>
            .
          </p>
        </section>

        {/* 9. Security */}
        <section>
          <h2 className="text-xl font-semibold text-warm-800">9. Security</h2>
          <p className="mt-3">
            We take reasonable measures to protect your data, including HTTPS
            encryption for all network communication, secure password hashing,
            encrypted credential storage, and regular security reviews. No
            system is perfectly secure, but we are committed to protecting
            your information.
          </p>
        </section>

        {/* 10. Children's Privacy */}
        <section>
          <h2 className="text-xl font-semibold text-warm-800">
            10. Children&apos;s Privacy
          </h2>
          <p className="mt-3">
            {SITE_NAME} is not directed at children under the age of 13. We do
            not knowingly collect personal information from children. If you
            believe a child has provided us with personal data, please contact
            us so we can delete it.
          </p>
        </section>

        {/* 11. Changes to This Policy */}
        <section>
          <h2 className="text-xl font-semibold text-warm-800">
            11. Changes to This Policy
          </h2>
          <p className="mt-3">
            We may update this Privacy Policy from time to time. When we do,
            we will revise the &ldquo;Last updated&rdquo; date at the top of
            this page. Continued use of the extension after changes
            constitutes your acceptance of the updated policy.
          </p>
        </section>

        {/* 12. Contact */}
        <section>
          <h2 className="text-xl font-semibold text-warm-800">
            12. Contact Information
          </h2>
          <p className="mt-3">
            If you have questions or concerns about this Privacy Policy or our
            data practices, please contact us at{' '}
            <a
              href={`mailto:${CONTACT_EMAIL}`}
              className="text-amber-600 hover:text-amber-700 underline"
            >
              {CONTACT_EMAIL}
            </a>
            .
          </p>
        </section>
      </div>
    </article>
  );
}
