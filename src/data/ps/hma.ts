import type { ProblemStatement } from '@/types';

const DOMAIN = {
  domainId: 'hma' as const,
  domainCode: 'HMA' as const,
  domainName: 'Healthcare, Medicine & Agriculture',
};

export const HMA_PROBLEM_STATEMENTS: readonly ProblemStatement[] = [
  {
    ...DOMAIN,
    id: 'UDB27-HMA-001',
    title: 'Offline-Ready Rural Maternal Health Companion',
    description:
      'Expectant mothers in rural areas often miss recommended prenatal checkups, nutrition guidance, or early danger-sign awareness due to language barriers and inconsistent access to health workers.',
    objective:
      'Build a gentle, multilingual health companion offering milestone reminders, plain-language nutrition tips, danger-sign checklists, and offline-accessible appointment records for families and ASHA workers.',
    suggestedTech: ['PWA', 'Voice Guidance', 'i18n'],
    difficulty: 'Beginner',
  },
  {
    ...DOMAIN,
    id: 'UDB27-HMA-002',
    title: 'Early Crop Leaf Disease Detection & Treatment Guide',
    description:
      'Smallholder farmers frequently misidentify fungal blights, bacterial spots, or nutrient deficiencies in paddy, cotton, or chili crops, leading to overuse of costly pesticides or avoidable yield loss.',
    objective:
      'Create a field-ready image assessment tool that identifies common crop leaf conditions offline, explains severity clearly, and suggests balanced organic and standard corrective practices in local languages.',
    suggestedTech: ['MobileNet', 'TensorFlow Lite', 'Flutter / PWA'],
    difficulty: 'Intermediate',
  },
  {
    ...DOMAIN,
    id: 'UDB27-HMA-003',
    title: 'Smart Blood Bank Availability & Emergency Donor Bridge',
    description:
      'During medical emergencies, families frantically call dozens of hospitals and social-media groups to locate rare blood groups with verified current stock.',
    objective:
      'Design a real-time blood inventory and donor-matching platform allowing verified blood banks to update unit counts rapidly and notify eligible nearby donors safely without exposing private phone numbers.',
    suggestedTech: ['React', 'Geolocation', 'Real-Time DB'],
    difficulty: 'Intermediate',
  },
  {
    ...DOMAIN,
    id: 'UDB27-HMA-004',
    title: 'Hospital OPD Triage & Waiting-Time Transparency Board',
    description:
      'Outpatient departments at government and district hospitals face intense morning crowding where patients wait hours without knowing queue movement or department counter changes.',
    objective:
      'Build a multilingual OPD flow system that supports priority triage indicators, live doctor-counter display boards, estimated wait ranges, and simplified digital registration slips.',
    suggestedTech: ['WebSockets', 'React', 'Node.js'],
    difficulty: 'Intermediate',
  },
  {
    ...DOMAIN,
    id: 'UDB27-HMA-005',
    title: 'Medication Adherence & Prescription Voice Explainer',
    description:
      'Elderly patients and caregivers frequently confuse similar-looking tablets, meal timings, and dosage schedules after discharge, especially when handwritten prescriptions use medical shorthand.',
    objective:
      'Create an assistive app that organizes verified prescription schedules into clear visual morning-afternoon-night cards with regional-language voice reminders and caregiver missed-dose alerts.',
    suggestedTech: ['OCR', 'Text-to-Speech', 'PWA'],
    difficulty: 'Beginner',
  },
  {
    ...DOMAIN,
    id: 'UDB27-HMA-006',
    title: 'Precision Irrigation Advisory Using Weather & Soil Data',
    description:
      'Farmers relying on fixed canal schedules or guesswork either over-irrigate fields—depleting groundwater and leaching nutrients—or miss critical moisture windows during dry spells.',
    objective:
      'Develop a decision-support tool combining crop growth stage, basic soil type, and local rainfall forecasts to recommend optimal irrigation timing and estimated water volume.',
    suggestedTech: ['Weather API', 'Python', 'Mobile Web'],
    difficulty: 'Intermediate',
  },
  {
    ...DOMAIN,
    id: 'UDB27-HMA-007',
    title: 'Farm-to-Market Direct Produce Price Transparency Hub',
    description:
      'Small farmers often sell harvested produce below fair value because they lack real-time visibility into nearby mandi rates, transport pooling costs, and direct buyer demand.',
    objective:
      'Build a clean regional-language marketplace and rate-comparison platform presenting daily market prices, nearby cold-storage availability, and shared-transport aggregation for farmer groups.',
    suggestedTech: ['PWA', 'Open Mandi Data', 'i18n'],
    difficulty: 'Beginner',
  },
  {
    ...DOMAIN,
    id: 'UDB27-HMA-008',
    title: 'Rural Tele-Triage & Primary Health Intake Assistant',
    description:
      'Remote primary health centers experience heavy doctor workloads where routine screening consumes time needed for urgent cases requiring immediate attention.',
    objective:
      'Design a structured nurse-assisted intake platform capturing vitals, symptom duration, and medical history in local languages to summarize concise pre-consultation briefs for remote doctors.',
    suggestedTech: ['React', 'FHIR Concepts', 'Low-Bandwidth Web'],
    difficulty: 'Intermediate',
  },
  {
    ...DOMAIN,
    id: 'UDB27-HMA-009',
    title: 'Soil Nutrient Report Decoder & Fertilizer Planner',
    description:
      'Even after receiving soil health cards, farmers struggle to interpret NPK ratios, pH values, and micronutrient readings into practical per-acre fertilizer quantities.',
    objective:
      'Create a visual soil-card interpreter that accepts manual inputs or scanned cards, translates nutrient gaps into simple recommendations tailored to the selected crop, and discourages excess chemical use.',
    suggestedTech: ['OCR', 'Rule Engine', 'React'],
    difficulty: 'Beginner',
  },
  {
    ...DOMAIN,
    id: 'UDB27-HMA-010',
    title: 'Post-Harvest Grain Moisture & Spoilage Risk Tracker',
    description:
      'Improper drying and humid warehouse conditions trigger fungal contamination and insect losses in stored rice, wheat, and pulses before produce reaches market.',
    objective:
      'Build a warehouse logging and alert platform tracking lot-wise moisture checks, ambient humidity trends, and recommended aeration or sale-priority windows to reduce post-harvest waste.',
    suggestedTech: ['IoT Optional', 'Web Dashboard', 'Alerting'],
    difficulty: 'Intermediate',
  },
  {
    ...DOMAIN,
    id: 'UDB27-HMA-011',
    title: 'Digital Immunization Card & Vaccine Reminder System',
    description:
      'Paper vaccination cards are easily lost or damaged when families relocate, leading to missed booster schedules and fragmented childhood health records.',
    objective:
      'Develop a portable digital immunization record supporting QR verification, offline lookup, national schedule timelines, and gentle multilingual reminders for upcoming doses.',
    suggestedTech: ['PWA', 'QR Codes', 'Encrypted Storage'],
    difficulty: 'Beginner',
  },
  {
    ...DOMAIN,
    id: 'UDB27-HMA-012',
    title: 'Community Mental Wellness & Stress Check-In Platform',
    description:
      'College students experiencing exam burnout, isolation, or anxiety hesitate to seek help due to stigma and uncertainty about how to connect with campus counselors.',
    objective:
      'Create a confidential, non-clinical wellness space offering guided self-reflection prompts, stress-relief routines, anonymous peer resources, and one-tap confidential booking with campus counselors.',
    suggestedTech: ['React', 'Privacy-First Design', 'TypeScript'],
    difficulty: 'Beginner',
  },
  {
    ...DOMAIN,
    id: 'UDB27-HMA-013',
    title: 'Cold-Chain Traceability for Perishable Produce',
    description:
      'Fruit, vegetable, and dairy supply chains suffer heavy losses because distributors cannot pinpoint where temperature delays or rough handling occurred between farm gate and retail shelf.',
    objective:
      'Build a batch-level traceability ledger with QR check-ins at pickup, transit, cold storage, and delivery hubs to highlight bottleneck segments and verify freshness history.',
    suggestedTech: ['QR Tracking', 'PostgreSQL', 'Analytics UI'],
    difficulty: 'Intermediate',
  },
  {
    ...DOMAIN,
    id: 'UDB27-HMA-014',
    title: 'First-Aid & Emergency Response Visual Guide',
    description:
      'During road accidents, snakebites, burns, or cardiac events, bystanders often panic or apply harmful home remedies while waiting for professional ambulance assistance.',
    objective:
      'Design a fast-loading, offline-first emergency guide providing calm step-by-step illustrated first-aid actions, what-not-to-do warnings, and one-tap local emergency calling.',
    suggestedTech: ['PWA', 'Offline Cache', 'Multilingual UI'],
    difficulty: 'Beginner',
  },
  {
    ...DOMAIN,
    id: 'UDB27-HMA-015',
    title: 'Vector-Borne Disease Outbreak Hotspot Mapper',
    description:
      'Seasonal spikes in dengue and malaria often catch local health bodies off guard because water-stagnation sightings and anonymized clinic counts are not viewed together geographically.',
    objective:
      'Create a public-health dashboard combining anonymized case clusters, rainfall history, and citizen water-stagnation reports to guide preventive fogging and awareness drives early.',
    suggestedTech: ['Leaflet / GIS', 'Time-Series', 'React'],
    difficulty: 'Intermediate',
  },
  {
    ...DOMAIN,
    id: 'UDB27-HMA-016',
    title: 'Smart Crop Rotation & Intercropping Advisory Tool',
    description:
      'Repeated monocropping gradually exhausts soil nitrogen, amplifies pest cycles, and locks farmers into volatile single-crop market prices.',
    objective:
      'Build an agronomic planning tool recommending sustainable crop-rotation and intercropping pairings based on soil profile, water availability, season, and local market resilience.',
    suggestedTech: ['Decision Engine', 'Python', 'Web App'],
    difficulty: 'Intermediate',
  },
  {
    ...DOMAIN,
    id: 'UDB27-HMA-017',
    title: 'Hospital Equipment Maintenance & Calibration Tracker',
    description:
      'Diagnostic machines, infusion pumps, and autoclaves in smaller hospitals sometimes operate past calibration dates or remain out of service because service logs sit in disconnected binders.',
    objective:
      'Develop a biomedical asset portal tracking calibration intervals, preventive service tickets, spare-part availability, and downtime alerts across hospital wards.',
    suggestedTech: ['React', 'PostgreSQL', 'QR Asset Tags'],
    difficulty: 'Intermediate',
  },
  {
    ...DOMAIN,
    id: 'UDB27-HMA-018',
    title: 'Livestock Health Symptom & Vet-Connect Portal',
    description:
      'Dairy and poultry farmers lose critical recovery time when livestock exhibit subtle fever, feed-drop, or hoof symptoms far from the nearest veterinary clinic.',
    objective:
      'Create a mobile-friendly livestock logbook where farmers track herd vaccinations, record symptom photos/notes in regional languages, and share structured case sheets with local veterinarians.',
    suggestedTech: ['PWA', 'Image Capture', 'i18n'],
    difficulty: 'Beginner',
  },
  {
    ...DOMAIN,
    id: 'UDB27-HMA-019',
    title: 'Drug Expiry & Essential Medicine Stock Balancer',
    description:
      'Primary health centers frequently face simultaneous stockouts of essential medicines in one clinic and expired surplus boxes sitting unused in another nearby facility.',
    objective:
      'Build a batch-level inventory network highlighting near-expiry medicine lots, forecasting consumption burn rates, and recommending inter-clinic redistribution before stock expires.',
    suggestedTech: ['Inventory Engine', 'TypeScript', 'Charts'],
    difficulty: 'Advanced',
  },
  {
    ...DOMAIN,
    id: 'UDB27-HMA-020',
    title: 'Assistive Meal & Nutrition Planner for Chronic Care',
    description:
      'Patients managing diabetes, hypertension, or kidney conditions struggle to translate generic dietary charts into familiar, affordable everyday regional meals.',
    objective:
      'Design a culturally adapted nutrition planner that maps common local ingredients against dietary constraints, flags high-sugar or high-sodium swaps, and creates weekly grocery checklists.',
    suggestedTech: ['Structured Nutrition DB', 'React', 'PWA'],
    difficulty: 'Beginner',
  },
] as const;
