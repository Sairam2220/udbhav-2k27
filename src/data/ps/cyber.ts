import type { ProblemStatement } from '@/types';

const DOMAIN = {
  domainId: 'cyber' as const,
  domainCode: 'CYBER' as const,
  domainName: 'Cybersecurity',
};

export const CYBER_PROBLEM_STATEMENTS: readonly ProblemStatement[] = [
  {
    ...DOMAIN,
    id: 'UDB27-CYBER-001',
    title: 'Regional-Language Phishing SMS & Link Inspector',
    description:
      'Fraudsters send convincing scam messages in Telugu, Hindi, and English that pose as banks, courier agencies, or scholarship portals, and many ordinary phone users cannot tell them apart from genuine alerts. Existing filters mainly check English blocklists and known bad URLs, so newly minted links slip through. The challenge is to inspect message intent, sender patterns, lookalike domains, and redirect chains in multiple languages and warn users clearly before they tap a risky link.',
  },
  {
    ...DOMAIN,
    id: 'UDB27-CYBER-002',
    title: 'Passwordless Campus Authentication Prototype',
    description:
      'Shared lab computers and reused passwords cause frequent account takeovers across college portals, and SMS one-time codes are vulnerable to SIM swaps and delayed delivery in low-signal areas. Students need a login that resists phishing without extra friction. The challenge is to design a passkey or hardware-backed authentication flow with safe device recovery, session timeouts, and clear guidance for first-time users.',
  },
  {
    ...DOMAIN,
    id: 'UDB27-CYBER-003',
    title: 'UPI & QR Code Tampering Verification Tool',
    description:
      'Merchants and students routinely scan printed or forwarded QR codes without checking them, which exposes them to sticker-swap attacks, spoofed payment handles, and deceptive collect requests. By the time money leaves an account, the damage is done. The challenge is to decode a QR payload offline, highlight mismatched payee details, detect suspicious redirects or non-payment schemes, and show a simple trust summary before the user confirms.',
  },
  {
    ...DOMAIN,
    id: 'UDB27-CYBER-004',
    title: 'Interactive Phishing Awareness Simulator for Students',
    description:
      'Static cybersecurity posters rarely change habits when real phishing emails imitate urgent placement drives or exam notices. Students need safe, realistic practice in spotting social-engineering clues. The challenge is to build a gamified simulator with harmless but believable email and chat scenarios, instant visual breakdowns of red flags, and progress tracking that makes learning stick.',
  },
  {
    ...DOMAIN,
    id: 'UDB27-CYBER-005',
    title: 'Privacy-First Personal Data Redactor for Documents',
    description:
      'Students and citizens routinely email or message scans of ID cards, resumes, and bills, exposing phone numbers, addresses, and signatures that then live on forever in backups and forwards. The challenge is to detect and permanently mask sensitive fields inside images and PDFs locally in the browser, so files never leave the user\'s device and the redaction cannot be undone.',
  },
  {
    ...DOMAIN,
    id: 'UDB27-CYBER-006',
    title: 'Real-Time Bruteforce & Anomaly Monitor for Web Logs',
    description:
      'Small student clubs, NGOs, and college departments run public web apps without a dedicated security team. They are often blind to credential-stuffing spikes, scraper abuse, and probing of hidden endpoints until something breaks. The challenge is to ingest ordinary server access logs, detect abnormal request rates and repeated authentication failures, and deliver concise, actionable alert digests.',
  },
  {
    ...DOMAIN,
    id: 'UDB27-CYBER-007',
    title: 'Public Wi-Fi & Rogue Hotspot Risk Detector',
    description:
      'Students connecting to café, hostel, or event Wi-Fi risk joining evil-twin networks, unencrypted portals, or DNS-hijacked access points that expose active sessions and credentials. There is no easy way for a non-specialist to judge a network. The challenge is to build a client diagnostic that checks encryption standards, gateway mismatches, unexpected certificate changes, and DNS integrity, then advises the user on a safe course of action.',
  },
  {
    ...DOMAIN,
    id: 'UDB27-CYBER-008',
    title: 'Encrypted Dead-Drop File Sharing for Sensitive Reports',
    description:
      'Sharing sensitive documents such as medical bills, question papers, or whistleblower evidence through standard chat links leaves unencrypted copies lingering in backups and forward chains. The challenge is to build an end-to-end encrypted file-sharing web app with client-side encryption, expiring download links, one-time access limits, and zero-knowledge server storage so only the recipient can open the file.',
  },
  {
    ...DOMAIN,
    id: 'UDB27-CYBER-009',
    title: 'Credential Leak & Secret Scanner for Student Repos',
    description:
      'Beginners often push API keys, database passwords, and cloud tokens straight into public Git repositories, leading to hijacked accounts and unexpected bills. The mistake is usually noticed only after the secrets are exposed. The challenge is to build a pre-commit and repository audit tool that catches high-entropy secrets and provider key patterns, blocks accidental .env commits, and gives step-by-step remediation instructions.',
  },
  {
    ...DOMAIN,
    id: 'UDB27-CYBER-010',
    title: 'Malicious Android App Permission Auditor',
    description:
      'Many people grant excessive permissions such as SMS reading, accessibility access, and overlay control to flashlight or utility apps installed from outside trusted stores, enabling silent fraud. Users have no practical way to judge what an app\'s permissions really mean. The challenge is to inspect an APK manifest or permission export, flag dangerous permission combinations relative to the app\'s category, and produce a plain-language risk report.',
  },
  {
    ...DOMAIN,
    id: 'UDB27-CYBER-011',
    title: 'Job & Internship Scam Verification Platform',
    description:
      'Final-year students are heavily targeted by fake remote-internship offers that demand registration deposits, cryptocurrency transfers, or banking credentials behind convincing corporate branding. The challenge is to verify offer emails and listings by examining domain age, payment demands, and known scam patterns alongside community reports, and flag fraudulent postings before students lose money.',
  },
  {
    ...DOMAIN,
    id: 'UDB27-CYBER-012',
    title: 'Zero-Trust Role & Access Control Visualizer',
    description:
      'Misconfigured cloud buckets and overly broad role policies cause a large share of data breaches, yet developers struggle to trace indirect permissions buried inside nested JSON policy documents. The challenge is to ingest RBAC or IAM role definitions, draw a visual policy graph that exposes over-permissive paths and orphaned admin privileges, and suggest least-privilege tightening rules.',
  },
  {
    ...DOMAIN,
    id: 'UDB27-CYBER-013',
    title: 'Tamper-Evident Digital Certificate Verification System',
    description:
      'Participation certificates, internship letters, and other credentials are easy to forge with basic editing tools, forcing recruiters and colleges to verify authenticity manually over email threads. The challenge is to build an issuance and verification system that embeds cryptographic digital signatures in QR codes, so any third party can confirm a certificate\'s integrity and issuer instantly.',
  },
  {
    ...DOMAIN,
    id: 'UDB27-CYBER-014',
    title: 'Browser Extension for Dark-Pattern & Tracker Alerts',
    description:
      'Online shops and content sites increasingly use deceptive cookie banners, hidden recurring charges, and aggressive third-party trackers that erode user consent and privacy. Most people click through without understanding what they are agreeing to. The challenge is to build a browser extension that highlights manipulative interface wording, flags unnecessary third-party tracking scripts on page load, and offers one-click privacy hygiene tips.',
  },
  {
    ...DOMAIN,
    id: 'UDB27-CYBER-015',
    title: 'Email Spoofing & Header Forensics Analyzer',
    description:
      'Non-technical staff cannot easily tell whether an urgent invoice email truly came from a partner domain or from a spoofed relay server that bypassed the spam filter. The challenge is to parse SPF, DKIM, and DMARC alignment, trace relay hops, and flag mismatched Reply-To addresses, then translate all of that into a clear verdict a regular employee can understand.',
  },
  {
    ...DOMAIN,
    id: 'UDB27-CYBER-016',
    title: 'Dependency Vulnerability & Supply-Chain Health Dashboard',
    description:
      'Student and startup projects import hundreds of open-source packages without tracking known vulnerabilities, abandoned maintainers, or suspicious version jumps. The challenge is to scan lockfiles against public advisory databases, rank vulnerabilities by reachability and severity, and guide developers toward safe upgrade paths in a clear dashboard.',
  },
  {
    ...DOMAIN,
    id: 'UDB27-CYBER-017',
    title: 'Behavioral Anomaly Detection for Digital Banking Fraud',
    description:
      'Static transaction amount limits miss subtle account-takeover fraud, where attackers send several small transfers from an unusual location or device rhythm right after a SIM change. The challenge is to build a fraud-scoring prototype that combines velocity, device consistency, and temporal behaviour on synthetic banking data to flag anomalous transfers with very few false alarms.',
  },
  {
    ...DOMAIN,
    id: 'UDB27-CYBER-018',
    title: 'Secure Steganography Detection Utility for Uploads',
    description:
      'Adversaries and malicious insiders can hide unauthorised payloads or exfiltrated data inside ordinary-looking PNG or JPEG attachments uploaded through web portals. The challenge is to inspect uploaded images for unusual entropy patterns, metadata anomalies, and trailing appended bytes so hidden payloads can be detected before files are stored or shared.',
  },
  {
    ...DOMAIN,
    id: 'UDB27-CYBER-019',
    title: 'Cyber Hygiene & Breach Exposure Self-Check Portal',
    description:
      'First-time internet users and senior citizens often lack awareness of basic account security — enabling two-factor authentication, auditing active logins, or checking whether their credentials appeared in known leaks. The challenge is to build a privacy-preserving self-check portal that uses k-anonymity lookups and guided checklists to help everyday users harden their email, banking, and social accounts.',
  },
  {
    ...DOMAIN,
    id: 'UDB27-CYBER-020',
    title: 'Ransomware Early-Warning File-Activity Watcher',
    description:
      'By the time a user notices locked files and a ransom note, thousands of documents on shared lab or office drives may already be encrypted beyond simple recovery. The challenge is to create a defensive endpoint prototype that uses canary files and rapid extension or entropy monitoring on a test directory to detect bulk-encryption bursts and trigger instant isolation alerts.',
  },
] as const;
