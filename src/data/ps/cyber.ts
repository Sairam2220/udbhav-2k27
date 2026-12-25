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
      'Fraudsters increasingly send convincing scam messages in Telugu, Hindi, and English posing as banks, courier agencies, or scholarship portals. Most existing filters only check known English blocklists and miss newly minted URLs.',
    objective:
      'Build a lightweight analyzer that inspects message intent, sender patterns, lookalike domains, and redirect chains in multiple languages to warn users clearly before they tap a risky link.',
    suggestedTech: ['Python', 'NLP', 'URL Heuristics', 'Mobile App'],
    difficulty: 'Beginner',
  },
  {
    ...DOMAIN,
    id: 'UDB27-CYBER-002',
    title: 'Passwordless Campus Authentication Prototype',
    description:
      'Shared lab computers and reused student passwords create frequent account takeovers across college portals. Traditional SMS OTPs are vulnerable to SIM swaps and delayed delivery in low-signal blocks.',
    objective:
      'Design a phishing-resistant authentication flow using cryptographic passkeys or hardware-backed keys, including safe device recovery procedures and session timeout controls.',
    suggestedTech: ['WebAuthn', 'FIDO2', 'Node.js', 'React'],
    difficulty: 'Intermediate',
  },
  {
    ...DOMAIN,
    id: 'UDB27-CYBER-003',
    title: 'UPI & QR Code Tampering Verification Tool',
    description:
      'Merchants and students often scan printed or forwarded QR codes blindly, exposing them to sticker-swap attacks, spoofed payment handles, and deceptive collect-request descriptions.',
    objective:
      'Create a verification scanner that decodes QR payloads offline, highlights mismatched payee metadata, detects suspicious redirects or non-payment URI schemes, and displays a clear trust summary.',
    suggestedTech: ['QR Parsing', 'PWA', 'TypeScript'],
    difficulty: 'Beginner',
  },
  {
    ...DOMAIN,
    id: 'UDB27-CYBER-004',
    title: 'Interactive Phishing Awareness Simulator for Students',
    description:
      'Static cybersecurity posters rarely change user habits when real phishing emails mimic urgent placement drives or exam notices. Students need safe, realistic practice identifying social-engineering clues.',
    objective:
      'Build a gamified simulation platform presenting harmless, realistic email and chat scenarios where learners spot red flags, receive instant visual breakdowns, and track improvement over time.',
    suggestedTech: ['React', 'TypeScript', 'JSON Scenarios'],
    difficulty: 'Beginner',
  },
  {
    ...DOMAIN,
    id: 'UDB27-CYBER-005',
    title: 'Privacy-First Personal Data Redactor for Documents',
    description:
      'Students and citizens routinely share scans of ID cards, resumes, and receipts over email or messaging apps, unintentionally exposing sensitive numbers, addresses, and signatures that persist indefinitely.',
    objective:
      'Develop a client-side tool that detects and permanently masks sensitive fields like phone numbers, IDs, and emails inside images or PDFs locally in the browser without uploading files to any server.',
    suggestedTech: ['Canvas API', 'Tesseract.js', 'WebAssembly'],
    difficulty: 'Intermediate',
  },
  {
    ...DOMAIN,
    id: 'UDB27-CYBER-006',
    title: 'Real-Time Bruteforce & Anomaly Monitor for Web Logs',
    description:
      'Small student clubs, NGOs, and college departments host public web apps without dedicated security teams, leaving them blind to credential-stuffing spikes, scraper abuse, and suspicious endpoint probing.',
    objective:
      'Create a lightweight log monitoring tool that ingests server access logs, detects abnormal request rates and repeated authentication failures, and sends concise, actionable alert digests.',
    suggestedTech: ['Go', 'Python', 'Elastic / SQLite', 'Alerting'],
    difficulty: 'Intermediate',
  },
  {
    ...DOMAIN,
    id: 'UDB27-CYBER-007',
    title: 'Public Wi-Fi & Rogue Hotspot Risk Detector',
    description:
      'Students connecting to cafes, hostels, or event venues risk joining evil-twin networks, unencrypted portals, or DNS-hijacked access points that expose active sessions.',
    objective:
      'Build a client diagnostic utility that checks encryption standards, gateway mismatches, unexpected certificate changes, and DNS integrity, advising users on safe connection actions.',
    suggestedTech: ['Python', 'Network Diagnostics', 'Scapy'],
    difficulty: 'Intermediate',
  },
  {
    ...DOMAIN,
    id: 'UDB27-CYBER-008',
    title: 'Encrypted Dead-Drop File Sharing for Sensitive Reports',
    description:
      'Sharing sensitive documents like medical bills, exam papers, or whistleblowing evidence over standard chat links leaves unencrypted copies lingering in backups and forwards.',
    objective:
      'Engineer an end-to-end encrypted file-sharing web app featuring client-side encryption, expiring download links, one-time access limits, and zero-knowledge server storage.',
    suggestedTech: ['Web Crypto API', 'AES-GCM', 'Node.js'],
    difficulty: 'Intermediate',
  },
  {
    ...DOMAIN,
    id: 'UDB27-CYBER-009',
    title: 'Credential Leak & Secret Scanner for Student Repos',
    description:
      'Beginners frequently push API keys, database passwords, and cloud tokens directly into public Git repositories by mistake, resulting in hijacked accounts and unexpected billing.',
    objective:
      'Build a pre-commit and repository audit tool that detects high-entropy secrets, provider key patterns, and accidental `.env` commits with step-by-step remediation instructions.',
    suggestedTech: ['Node.js', 'Regex & Entropy', 'Git Hooks'],
    difficulty: 'Beginner',
  },
  {
    ...DOMAIN,
    id: 'UDB27-CYBER-010',
    title: 'Malicious Android App Permission Auditor',
    description:
      'Users routinely grant excessive permissions—like SMS reading, accessibility access, and overlay control—to flashlight or utility apps downloaded outside trusted stores, enabling silent fraud.',
    objective:
      'Create an analysis tool that inspects APK manifests or permission exports, highlights dangerous permission combinations relative to an app’s stated category, and generates a plain-language risk report.',
    suggestedTech: ['Python', 'APKTool', 'Android Security'],
    difficulty: 'Intermediate',
  },
  {
    ...DOMAIN,
    id: 'UDB27-CYBER-011',
    title: 'Job & Internship Scam Verification Platform',
    description:
      'Final-year students are heavily targeted by fake remote-internship offers demanding registration deposits, cryptocurrency transfers, or personal banking credentials under convincing corporate branding.',
    objective:
      'Design a verification helper that evaluates offer emails, domain age, payment demands, and known scam patterns alongside community-verified warning signs to flag fraudulent listings.',
    suggestedTech: ['TypeScript', 'WHOIS / DNS', 'Web App'],
    difficulty: 'Beginner',
  },
  {
    ...DOMAIN,
    id: 'UDB27-CYBER-012',
    title: 'Zero-Trust Role & Access Control Visualizer',
    description:
      'Misconfigured cloud buckets and overly broad role policies cause a large share of data breaches, yet developers struggle to trace indirect permissions buried inside nested JSON policy documents.',
    objective:
      'Build a visual policy graph tool that ingests RBAC or IAM role definitions, surfaces overly permissive paths and orphaned admin privileges, and suggests least-privilege tightening rules.',
    suggestedTech: ['React', 'Graph Visualization', 'JSON Schema'],
    difficulty: 'Advanced',
  },
  {
    ...DOMAIN,
    id: 'UDB27-CYBER-013',
    title: 'Tamper-Evident Digital Certificate Verification System',
    description:
      'Event participation certificates and internship letters are easy to forge using basic editing tools, forcing recruiters and colleges to verify authenticity manually over email threads.',
    objective:
      'Create an issuance and verification system using cryptographic digital signatures embedded in QR codes so any third party can validate a certificate’s integrity and issuer instantly.',
    suggestedTech: ['Ed25519', 'Node.js', 'QR Verification'],
    difficulty: 'Intermediate',
  },
  {
    ...DOMAIN,
    id: 'UDB27-CYBER-014',
    title: 'Browser Extension for Dark-Pattern & Tracker Alerts',
    description:
      'E-commerce and content sites increasingly use deceptive cookie banners, hidden recurring charges, and aggressive third-party trackers that erode user consent and privacy.',
    objective:
      'Build a privacy extension that highlights manipulative UI wording, flags unnecessary third-party tracking scripts on page load, and offers one-click privacy hygiene tips.',
    suggestedTech: ['WebExtensions API', 'TypeScript', 'DOM Analysis'],
    difficulty: 'Intermediate',
  },
  {
    ...DOMAIN,
    id: 'UDB27-CYBER-015',
    title: 'Email Spoofing & Header Forensics Analyzer',
    description:
      'Non-technical staff cannot easily tell whether an urgent invoice email truly originated from a partner domain or from a spoofed relay server bypassing basic spam folders.',
    objective:
      'Develop a visual email header analyzer that parses SPF, DKIM, and DMARC alignment, traces relay hops, flags mismatched Reply-To addresses, and translates findings into clear verdicts.',
    suggestedTech: ['Python', 'Email Parsing', 'React'],
    difficulty: 'Beginner',
  },
  {
    ...DOMAIN,
    id: 'UDB27-CYBER-016',
    title: 'Dependency Vulnerability & Supply-Chain Health Dashboard',
    description:
      'Student and startup projects import hundreds of open-source packages without tracking known vulnerabilities, abandoned maintainers, or suspicious version jumps.',
    objective:
      'Create a dashboard that scans lockfiles against public advisory databases, ranks vulnerabilities by reachability and severity, and guides developers toward safe upgrade paths.',
    suggestedTech: ['OSV API', 'Node.js', 'TypeScript'],
    difficulty: 'Intermediate',
  },
  {
    ...DOMAIN,
    id: 'UDB27-CYBER-017',
    title: 'Behavioral Anomaly Detection for Digital Banking Fraud',
    description:
      'Static transaction amount limits miss subtle account-takeover fraud where attackers send multiple small transfers from an unusual location or device rhythm right after a SIM change.',
    objective:
      'Design a fraud scoring prototype combining velocity features, device consistency, and temporal behavior on synthetic banking datasets to flag anomalous transfers with minimal false alarms.',
    suggestedTech: ['Isolation Forest', 'Python', 'FastAPI'],
    difficulty: 'Advanced',
  },
  {
    ...DOMAIN,
    id: 'UDB27-CYBER-018',
    title: 'Secure Steganography Detection Utility for Uploads',
    description:
      'Adversaries and malicious insiders can hide unauthorized payloads or exfiltrated data inside seemingly ordinary PNG or JPEG attachments uploaded through web portals.',
    objective:
      'Build an inspection utility that performs basic statistical and metadata checks on uploaded images to detect unusual entropy patterns, trailing appended bytes, and suspect hidden payloads.',
    suggestedTech: ['Python', 'Image Metadata', 'Statistical Analysis'],
    difficulty: 'Advanced',
  },
  {
    ...DOMAIN,
    id: 'UDB27-CYBER-019',
    title: 'Cyber Hygiene & Breach Exposure Self-Check Portal',
    description:
      'First-time internet users and senior citizens often lack awareness of basic account security—such as enabling 2FA, auditing active logins, or checking whether their credentials appeared in known leaks.',
    objective:
      'Develop a privacy-safe self-check web app using k-anonymity lookups and guided interactive checklists to help everyday users harden their email, banking, and social accounts.',
    suggestedTech: ['HaveIBeenPwned k-Anonymity', 'React', 'SHA-1'],
    difficulty: 'Beginner',
  },
  {
    ...DOMAIN,
    id: 'UDB27-CYBER-020',
    title: 'Ransomware Early-Warning File-Activity Watcher',
    description:
      'By the time a user notices locked files and ransom notes, thousands of documents in shared lab or office drives may already be overwritten beyond simple recovery.',
    objective:
      'Create a defensive endpoint prototype using canary files and rapid extension/entropy monitoring on a test directory to detect suspicious bulk encryption bursts and trigger instant isolation alerts.',
    suggestedTech: ['Python', 'Watchdog', 'Entropy Checks'],
    difficulty: 'Advanced',
  },
] as const;
