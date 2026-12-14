import LegalDocument, { type LegalSection } from "@/components/legal/legal-document"
import { LEGAL } from "@/lib/legal"

const sections: LegalSection[] = [
	{
		id: "about",
		title: "About these terms",
		body: (
			<>
				<p>
					These Terms of Service ("Terms") are a binding agreement between you and{" "}
					{LEGAL.operator} ("we", "us"), the operator of {LEGAL.appName} at{" "}
					<a href={LEGAL.website}>{LEGAL.website}</a> and its installable app (the
					"Service"). By creating an account, continuing with Google or otherwise
					using the Service, you accept these Terms and our{" "}
					<a href="/privacy">Privacy Policy</a>. If you do not agree, do not use the
					Service.
				</p>
				<p>
					These Terms are governed by the laws of Kenya, including the Consumer
					Protection Act, 2012, the Data Protection Act, 2019 and the Computer
					Misuse and Cybercrimes Act, 2018. Nothing in these Terms takes away
					rights you have under those laws that cannot be waived.
				</p>
			</>
		),
	},
	{
		id: "service",
		title: "What the Service is (and is not)",
		body: (
			<>
				<p>
					{LEGAL.appName} is a personal record-keeping tool. It helps you track
					accounts, categories and transactions, import transactions from
					M-Pesa and bank SMS messages, receipt photos and 1Money CSV exports, and
					read AI-generated summaries of your spending.
				</p>
				<ul>
					<li>
						We are not a bank, a payment service provider, a mobile money
						operator or a lender. The Service does not hold, move or pay out money,
						and it does not connect to your bank or M-Pesa account. Balances in
						the app are only the figures you and your imports have recorded.
					</li>
					<li>
						We do not give financial, investment, tax, accounting or legal advice.
						Category suggestions, summaries and other AI output are general
						information generated automatically. Do not rely on them as advice;
						speak to a qualified professional before making financial decisions.
					</li>
					<li>
						The Service is currently free. If we ever introduce paid features, we
						will tell you the price before you are charged.
					</li>
				</ul>
			</>
		),
	},
	{
		id: "eligibility",
		title: "Eligibility and your account",
		body: (
			<>
				<p>
					You must be at least 18 years old to use the Service, or have the consent
					and supervision of a parent or legal guardian who accepts these Terms on
					your behalf.
				</p>
				<ul>
					<li>Give accurate information and keep it up to date.</li>
					<li>
						Keep your password, passkeys, two-factor codes and devices secure. The
						app lock helps protect the app on a shared device, but you remain
						responsible for activity on your account. Tell us at once at{" "}
						<a href={`mailto:${LEGAL.supportEmail}`}>{LEGAL.supportEmail}</a> if
						you think it has been compromised.
					</li>
					<li>Use the Service only for your own personal or household finances.</li>
				</ul>
			</>
		),
	},
	{
		id: "your-data",
		title: "Your data and what you import",
		body: (
			<>
				<p>
					You keep ownership of the data you add, including transactions, SMS
					messages, receipt images and imported files. You give us permission to
					store, process and analyse it (including with the AI providers listed in
					our <a href="/privacy">Privacy Policy</a>) only to provide the Service to
					you.
				</p>
				<p>By adding data to the Service you confirm that:</p>
				<ul>
					<li>
						it relates to your own finances, or you have the right to use it (for
						example, messages and receipts you received yourself);
					</li>
					<li>
						you understand that SMS messages and receipts often contain the names,
						phone numbers, till or account numbers of other people and businesses,
						and you are responsible for importing that information lawfully and
						only for your own record keeping; and
					</li>
					<li>
						you will not upload anything unlawful, malicious, or that you are not
						entitled to share.
					</li>
				</ul>
			</>
		),
	},
	{
		id: "accuracy",
		title: "Accuracy of imports and AI results",
		body: (
			<>
				<p>
					Reading SMS messages, scanning receipts, importing files and suggesting
					categories are automated and may be incomplete or wrong. Amounts,
					dates, merchants, taxes and categories can be misread, and summaries can
					contain mistakes.
				</p>
				<p>
					Review what the app records before relying on it, and keep your original
					statements, messages and receipts. Your bank, M-Pesa and official
					statements are the authoritative record, not the Service.
				</p>
			</>
		),
	},
	{
		id: "acceptable-use",
		title: "Acceptable use",
		body: (
			<>
				<p>You must not:</p>
				<ul>
					<li>use the Service for fraud, money laundering or any unlawful purpose;</li>
					<li>
						access or try to access another person's account or data without
						their permission;
					</li>
					<li>
						upload malware, or try to break, overload, scrape, reverse engineer or
						gain unauthorised access to the Service; or
					</li>
					<li>
						misuse the AI features, for example by trying to extract other users'
						data or make the Service produce harmful output.
					</li>
				</ul>
				<p>
					We may limit, suspend or close accounts that break these rules or the
					law, and we may report illegal activity to the authorities.
				</p>
			</>
		),
	},
	{
		id: "termination",
		title: "Closing your account",
		body: (
			<>
				<p>
					You can delete your account at any time from Settings. Deleting your
					account permanently removes your accounts, transactions, SMS imports,
					receipts and summaries as described in our{" "}
					<a href="/privacy">Privacy Policy</a>, and it cannot be undone. If you
					want a copy of your data first, email{" "}
					<a href={`mailto:${LEGAL.privacyEmail}`}>{LEGAL.privacyEmail}</a>.
				</p>
				<p>
					We may suspend or close your account if you break these Terms, if
					required by law, or to protect users or the Service. Where reasonable,
					we will tell you why and give you a chance to respond. We may also stop
					offering the Service; if we do, we will give you reasonable notice so
					you can request a copy of your data.
				</p>
			</>
		),
	},
	{
		id: "liability",
		title: "Disclaimers and liability",
		body: (
			<>
				<p>
					The Service is provided "as is" and "as available". We work to keep it
					running and secure, but we do not promise it will be uninterrupted,
					error free or that data will never be lost. Keep your own records of
					anything important.
				</p>
				<p>
					To the extent the law allows, we are not liable for indirect or
					consequential loss, loss of profits, financial decisions you make based
					on the Service, or loss of data. Because the Service is free, our total
					liability to you for any claim is limited to KES 1,000. Nothing in these
					Terms limits liability for fraud, for death or personal injury caused by
					negligence, or any liability that cannot be limited under Kenyan law.
				</p>
			</>
		),
	},
	{
		id: "changes",
		title: "Changes to the Service and these Terms",
		body: (
			<p>
				We may update these Terms to reflect changes to the Service or the law. We
				will post the new version here, update the date above and, for material
				changes, notify you in the app or by email before they take effect. If you
				keep using the Service after that, you accept the updated Terms.
			</p>
		),
	},
	{
		id: "law",
		title: "Governing law and disputes",
		body: (
			<p>
				These Terms are governed by the laws of Kenya. If you have a complaint,
				contact us first and we will try to resolve it within 30 days. Any dispute
				we cannot resolve will be decided by the courts of Kenya.
			</p>
		),
	},
	{
		id: "contact",
		title: "Contact us",
		body: (
			<p>
				Questions about these Terms: email{" "}
				<a href={`mailto:${LEGAL.supportEmail}`}>{LEGAL.supportEmail}</a>.
			</p>
		),
	},
]

export default function Terms() {
	return (
		<LegalDocument
			title="Terms of Service"
			intro={
				<p>
					Please read these Terms carefully. They explain your rights and
					obligations when you use {LEGAL.appName} to keep track of your money.
				</p>
			}
			sections={sections}
		/>
	)
}
