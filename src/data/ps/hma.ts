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
      'Expectant mothers in rural areas often miss recommended prenatal checkups, nutrition guidance, and early warning signs because of language barriers and inconsistent access to health workers. Families and ASHA workers need a tool that works even without steady mobile data. The challenge is to build a multilingual, offline-ready health companion with milestone reminders, plain-language nutrition tips, danger-sign checklists, and appointment records that stay accessible in the village.',
  },
  {
    ...DOMAIN,
    id: 'UDB27-HMA-002',
    title: 'Early Crop Leaf Disease Detection & Treatment Guide',
    description:
      'Smallholder farmers frequently misidentify fungal blights, bacterial spots, or nutrient deficiencies in paddy, cotton, and chilli crops, leading to overuse of costly pesticides or avoidable yield loss. The challenge is to create a field-ready tool that identifies common crop leaf conditions offline, explains severity clearly, and offers balanced corrective guidance in local languages.',
  },
  {
    ...DOMAIN,
    id: 'UDB27-HMA-003',
    title: 'Smart Blood Bank Availability & Emergency Donor Bridge',
    description:
      'During medical emergencies, families frantically call dozens of hospitals and social-media groups to locate rare blood groups with verified current stock, often arriving too late. The challenge is to design a real-time blood inventory and donor-matching platform where verified blood banks can update unit counts quickly and eligible nearby donors are notified safely without exposing private phone numbers.',
  },
  {
    ...DOMAIN,
    id: 'UDB27-HMA-004',
    title: 'Hospital OPD Triage & Waiting-Time Transparency Board',
    description:
      'Outpatient departments at government and district hospitals face intense morning crowding, with patients waiting hours without knowing how the queue is moving or whether their counter has changed. The challenge is to build a multilingual OPD flow system with priority triage indicators, live doctor-counter displays, estimated wait ranges, and simple digital registration slips.',
  },
  {
    ...DOMAIN,
    id: 'UDB27-HMA-005',
    title: 'Medication Adherence & Prescription Voice Explainer',
    description:
      'Elderly patients and caregivers frequently confuse similar-looking tablets, meal timings, and dosage schedules after discharge, especially when handwritten prescriptions use medical shorthand. The challenge is to create an assistive app that turns verified prescription schedules into clear morning-afternoon-night cards with regional-language voice reminders and alerts for caregivers when a dose is missed.',
  },
  {
    ...DOMAIN,
    id: 'UDB27-HMA-006',
    title: 'Precision Irrigation Advisory Using Weather & Soil Data',
    description:
      'Farmers relying on fixed canal schedules or guesswork either over-irrigate, depleting groundwater and leaching nutrients, or miss critical moisture windows during dry spells. The challenge is to build a decision-support tool that combines crop growth stage, basic soil type, and local rainfall forecasts to recommend when and how much to irrigate.',
  },
  {
    ...DOMAIN,
    id: 'UDB27-HMA-007',
    title: 'Farm-to-Market Direct Produce Price Transparency Hub',
    description:
      'Small farmers often sell harvested produce below fair value because they lack real-time visibility into nearby mandi rates, transport pooling costs, and direct buyer demand. The challenge is to build a clean regional-language market and rate-comparison platform showing daily prices, nearby cold-storage availability, and shared-transport options for farmer groups.',
  },
  {
    ...DOMAIN,
    id: 'UDB27-HMA-008',
    title: 'Rural Tele-Triage & Primary Health Intake Assistant',
    description:
      'Remote primary health centres carry heavy doctor workloads, so routine screening consumes time needed for urgent cases. The challenge is to design a structured, nurse-assisted intake platform that captures vitals, symptom duration, and medical history in local languages and produces a concise pre-consultation brief for remote doctors.',
  },
  {
    ...DOMAIN,
    id: 'UDB27-HMA-009',
    title: 'Soil Nutrient Report Decoder & Fertilizer Planner',
    description:
      'Even after receiving soil health cards, farmers struggle to turn NPK ratios, pH values, and micronutrient readings into practical per-acre fertilizer quantities, so they either guess or over-apply chemicals. The challenge is to build a visual soil-card interpreter that accepts manual inputs or scanned cards, translates nutrient gaps into crop-specific guidance, and discourages excess chemical use.',
  },
  {
    ...DOMAIN,
    id: 'UDB27-HMA-010',
    title: 'Post-Harvest Grain Moisture & Spoilage Risk Tracker',
    description:
      'Improper drying and humid warehouse conditions trigger fungal contamination and insect losses in stored rice, wheat, and pulses before produce reaches market. The challenge is to build a warehouse logging and alert platform that tracks lot-wise moisture checks and humidity trends and recommends aeration or sale-priority windows to cut post-harvest waste.',
  },
  {
    ...DOMAIN,
    id: 'UDB27-HMA-011',
    title: 'Digital Immunization Card & Vaccine Reminder System',
    description:
      'Paper vaccination cards are easily lost or damaged when families relocate, leading to missed booster schedules and fragmented childhood health records. The challenge is to develop a portable digital immunisation record with QR verification, offline lookup, national schedule timelines, and gentle multilingual reminders for upcoming doses.',
  },
  {
    ...DOMAIN,
    id: 'UDB27-HMA-012',
    title: 'Community Mental Wellness & Stress Check-In Platform',
    description:
      'College students experiencing exam burnout, isolation, or anxiety hesitate to seek help because of stigma and uncertainty about how to reach campus counsellors. The challenge is to create a confidential, non-clinical wellness space offering guided self-reflection prompts, stress-relief routines, anonymous peer resources, and one-tap confidential booking with counsellors.',
  },
  {
    ...DOMAIN,
    id: 'UDB27-HMA-013',
    title: 'Cold-Chain Traceability for Perishable Produce',
    description:
      'Fruit, vegetable, and dairy supply chains suffer heavy losses because distributors cannot pinpoint where temperature delays or rough handling occurred between farm gate and retail shelf. The challenge is to build a batch-level traceability ledger with QR check-ins at pickup, transit, cold storage, and delivery to highlight bottlenecks and verify freshness history.',
  },
  {
    ...DOMAIN,
    id: 'UDB27-HMA-014',
    title: 'First-Aid & Emergency Response Visual Guide',
    description:
      'During road accidents, snakebites, burns, or cardiac events, bystanders often panic or apply harmful home remedies while waiting for an ambulance. The challenge is to design a fast-loading, offline-first emergency guide with calm step-by-step illustrated first-aid actions, clear what-not-to-do warnings, and one-tap local emergency calling.',
  },
  {
    ...DOMAIN,
    id: 'UDB27-HMA-015',
    title: 'Vector-Borne Disease Outbreak Hotspot Mapper',
    description:
      'Seasonal spikes in dengue and malaria often catch local health bodies off guard because water-stagnation sightings and anonymised clinic counts are not viewed together geographically. The challenge is to create a public-health dashboard combining anonymised case clusters, rainfall history, and citizen water-stagnation reports to guide preventive fogging and awareness drives early.',
  },
  {
    ...DOMAIN,
    id: 'UDB27-HMA-016',
    title: 'Smart Crop Rotation & Intercropping Advisory Tool',
    description:
      'Repeated monocropping gradually exhausts soil nitrogen, amplifies pest cycles, and locks farmers into volatile single-crop prices. The challenge is to build an agronomic planning tool that recommends sustainable crop-rotation and intercropping pairings based on soil profile, water availability, season, and local market resilience.',
  },
  {
    ...DOMAIN,
    id: 'UDB27-HMA-017',
    title: 'Hospital Equipment Maintenance & Calibration Tracker',
    description:
      'Diagnostic machines, infusion pumps, and autoclaves in smaller hospitals sometimes run past calibration dates or stay out of service because service logs sit in disconnected binders. The challenge is to develop a biomedical asset portal that tracks calibration intervals, preventive service tickets, spare-part availability, and downtime alerts across wards.',
  },
  {
    ...DOMAIN,
    id: 'UDB27-HMA-018',
    title: 'Livestock Health Symptom & Vet-Connect Portal',
    description:
      'Dairy and poultry farmers lose critical recovery time when livestock show subtle fever, feed-drop, or hoof symptoms far from the nearest veterinary clinic. The challenge is to create a mobile-friendly livestock logbook where farmers record vaccinations and symptom notes in regional languages and share structured case sheets with local vets.',
  },
  {
    ...DOMAIN,
    id: 'UDB27-HMA-019',
    title: 'Drug Expiry & Essential Medicine Stock Balancer',
    description:
      'Primary health centres often face simultaneous stockouts of essential medicines in one clinic while expired surplus boxes sit unused at a nearby facility. The challenge is to build a batch-level inventory network that highlights near-expiry lots, forecasts consumption, and recommends inter-clinic redistribution before medicines expire.',
  },
  {
    ...DOMAIN,
    id: 'UDB27-HMA-020',
    title: 'Assistive Meal & Nutrition Planner for Chronic Care',
    description:
      'Patients managing diabetes, hypertension, or kidney conditions struggle to translate generic dietary charts into familiar, affordable regional meals. The challenge is to design a culturally adapted nutrition planner that maps common local ingredients against dietary constraints, flags high-sugar or high-sodium swaps, and builds weekly grocery checklists.',
  },
] as const;
