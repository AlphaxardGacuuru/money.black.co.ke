import LegalDocument, { type LegalSection } from "@/components/legal/legal-document"
import { LEGAL } from "@/lib/legal"

const sections: LegalSection[] = [
	{
		id: "who-we-are",
		title: "Who we are",
		body: (
			<p>
				{LEGAL.appName} is operated by {LEGAL.operator} in Kenya. We are the data
				controller for the personal data described in this policy, and we process
				it in line with the Data Protection Act, 2019 and its regulations. For
				anything about your data, email{" "}
				<a href={`mailto:${LEGAL.privacyEmail}`}>{LEGAL.privacyEmail}</a>.
			</p>
		),
	},
	{
		id: "data-we-collect",
		title: "Data we collect",
		body: (
			<>
				<p>
					<strong>Account data:</strong> your name, email address, password (stored
					only as a secure hash), phone number (with a hashed copy used for
					matching), gender, profile photo and settings. If you continue with
					Google, we receive your name, email address, profile photo and Google
					account ID. If you turn on two-factor authentication or passkeys, we
					store the details needed to verify them (never your fingerprint or face
					data, which stay on your device).
				</p>
				<p>
					<strong>Financial records you add:</strong> accounts and balances,
					categories, transactions and their notes, and monthly summaries.
				</p>
				<p>
					<strong>SMS messages you paste or share:</strong> the full text of each
					message and its sender, plus what we extract from it, such as amounts,
					dates, transaction references, balances and the names or numbers of the
					people and businesses you paid or received money from.
				</p>
				<p>
					<strong>Receipts and imports:</strong> receipt images you upload and what
					we extract from them (merchant, items, totals and tax), and 1Money CSV
					files you import.
				</p>
				<p>
					<strong>Usage and device data:</strong> IP address, browser and device
					type, log in history, when you were last active, records of your use of
					AI features (which feature, the model and the amount used), push
					notification subscriptions, and category corrections you make so the
					app can learn your preferences.
				</p>
			</>
		),
	},
	{
		id: "third-parties",
		title: "Information about other people",
		body: (
			<p>
				SMS messages and receipts often name the people and businesses you deal
				with (for example "Sent to JANE DOE 0712..."). We only process that
				information to keep your records for you; we do not use it to contact
				them or build profiles of them. You are responsible for only importing
				messages and receipts you are entitled to use. If you believe your
				details appear in someone's records here and want to raise it, contact
				us.
			</p>
		),
	},
	{
		id: "how-we-use",
		title: "How we use your data and our legal bases",
		body: (
			<ul>
				<li>
					<strong>To provide the Service</strong> (performance of our contract with
					you): creating your account, storing your records, reading SMS messages
					and receipts, suggesting categories, producing summaries and sending
					notifications.
				</li>
				<li>
					<strong>To keep the Service safe</strong> (legitimate interests):
					securing accounts, recording sign-ins, preventing fraud and abuse, and
					enforcing our Terms.
				</li>
				<li>
					<strong>To run and improve the Service</strong> (legitimate interests):
					monitoring errors, performance and AI costs, and fixing problems.
				</li>
				<li>
					<strong>To meet legal obligations:</strong> responding to lawful requests
					and keeping records the law requires.
				</li>
				<li>
					<strong>With your consent:</strong> push notifications and optional
					emails. You can withdraw consent at any time in Settings or your browser.
				</li>
			</ul>
		),
	},
	{
		id: "ai",
		title: "How AI features use your data",
		body: (
			<>
				<p>
					To read SMS messages and receipt images, suggest categories and write
					monthly spending summaries, we send the relevant content (such as the
					message text, the receipt image, or your transactions and category
					totals for the period) to Google's Gemini API, which processes it on our
					behalf and returns the result.
				</p>
				<p>
					We use these results only to provide the Service to you. We do not use
					your data to train our own AI models. AI output can be wrong, so check
					it before relying on it.
				</p>
			</>
		),
	},
	{
		id: "visibility",
		title: "Who can see your data",
		body: (
			<p>
				Your financial records are private to your account. Other users cannot see
				them. A small number of our authorised administrators can access account
				and usage information (such as sign-in history and AI usage) to run,
				secure and support the Service, and may view other records only when
				needed to fix a problem, investigate abuse, or when you ask us to.
			</p>
		),
	},
	{
		id: "sharing",
		title: "Who we share data with",
		body: (
			<>
				<p>
					We do not sell your personal data. We share it only with service
					providers who process it on our behalf under contract, and only as needed:
				</p>
				<ul>
					<li>
						Google, for Google sign-in and for the Gemini AI features described
						above;
					</li>
					<li>Mailgun, to send emails;</li>
					<li>
						browser push services (such as Google, Apple and Mozilla), to deliver
						push notifications;
					</li>
					<li>
						our hosting provider, which stores the database and uploaded files
						(including receipt images), and Laravel Nightwatch for error and
						performance monitoring;
					</li>
					<li>Bunny Fonts, which serves the fonts used by the app.</li>
				</ul>
				<p>
					We may also disclose data when required by law, a court order or a
					lawful request from a public authority, or to protect the rights and
					safety of our users or the public.
				</p>
			</>
		),
	},
	{
		id: "transfers",
		title: "Transfers outside Kenya",
		body: (
			<p>
				Some of our providers, including Google, store or process data outside
				Kenya, for example in the European Union or the United States. When we
				transfer data abroad we do so in line with Part VI of the Data Protection
				Act, 2019, relying on providers that offer appropriate safeguards for
				personal data.
			</p>
		),
	},
	{
		id: "retention",
		title: "How long we keep data",
		body: (
			<ul>
				<li>
					Account data, financial records, SMS imports and receipts: for as long
					as your account is open, or until you delete them. When you delete your
					account we delete it, except where the law requires us to keep it.
				</li>
				<li>Sign-in history: 180 days.</li>
				<li>
					Temporary uploads that were never completed are deleted automatically.
				</li>
				<li>Backups are overwritten on a rolling basis.</li>
			</ul>
		),
	},
	{
		id: "security",
		title: "How we protect your data",
		body: (
			<p>
				We use encryption in transit (HTTPS), hashed passwords, optional two-factor
				authentication and passkeys, an optional app lock, access controls and
				monitoring to protect your data. No system is perfectly secure. If a
				breach is likely to put you at risk, we will notify you and the Office of
				the Data Protection Commissioner as the law requires.
			</p>
		),
	},
	{
		id: "rights",
		title: "Your rights",
		body: (
			<>
				<p>Under the Data Protection Act, 2019 you have the right to:</p>
				<ul>
					<li>be informed of how your data is used;</li>
					<li>access the personal data we hold about you;</li>
					<li>have inaccurate or misleading data corrected;</li>
					<li>have your data deleted;</li>
					<li>object to or restrict processing of your data;</li>
					<li>receive your data in a portable format; and</li>
					<li>withdraw consent where we rely on it.</li>
				</ul>
				<p>
					You can edit or delete your records, update your profile and delete your
					account in the app. To get a copy of your data, or for anything else,
					email <a href={`mailto:${LEGAL.privacyEmail}`}>{LEGAL.privacyEmail}</a>.
					We will respond within the time the law requires. If you are not
					satisfied, you can complain to the Office of the Data Protection
					Commissioner at{" "}
					<a
						href="https://www.odpc.go.ke"
						target="_blank"
						rel="noreferrer">
						www.odpc.go.ke
					</a>
					.
				</p>
			</>
		),
	},
	{
		id: "cookies",
		title: "Cookies and local storage",
		body: (
			<>
				<p>
					We use only the cookies and browser storage needed to run the Service:
				</p>
				<ul>
					<li>session and security (XSRF) cookies that keep you logged in;</li>
					<li>
						your log in token and app preferences (such as date filters), saved in
						your browser's local storage;
					</li>
					<li>your theme (appearance) and sidebar preferences; and</li>
					<li>a short-lived cookie that remembers who invited you, if anyone.</li>
				</ul>
				<p>
					We do not use advertising or third-party tracking cookies. You can clear
					cookies and site data in your browser at any time, which will log you
					out.
				</p>
			</>
		),
	},
	{
		id: "children",
		title: "Children",
		body: (
			<p>
				The Service is meant for people aged 18 and over. Anyone younger may only
				use it with the consent and supervision of a parent or guardian. If you
				believe a child has given us personal data without that consent, contact
				us and we will delete it.
			</p>
		),
	},
	{
		id: "changes",
		title: "Changes to this policy",
		body: (
			<p>
				We may update this policy from time to time. We will post the new version
				here and update the date above. For material changes we will also notify
				you in the app or by email.
			</p>
		),
	},
]

export default function Privacy() {
	return (
		<LegalDocument
			title="Privacy Policy"
			intro={
				<p>
					This policy explains what personal data {LEGAL.appName} collects, why,
					who we share it with and the rights you have over it. Because the app
					holds your financial records, we keep them private to you and use them
					only to provide the Service.
				</p>
			}
			sections={sections}
		/>
	)
}
