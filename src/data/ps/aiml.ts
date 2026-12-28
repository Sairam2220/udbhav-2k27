import type { ProblemStatement } from '@/types';

const DOMAIN = {
  domainId: 'aiml' as const,
  domainCode: 'AIML' as const,
  domainName: 'Artificial Intelligence & Machine Learning',
};

export const AIML_PROBLEM_STATEMENTS: readonly ProblemStatement[] = [
  {
    ...DOMAIN,
    id: 'UDB27-AIML-001',
    title: 'Regional Language Handwritten Notes Digitizer',
    description:
      'Students, teachers, and local government offices still depend heavily on handwritten notes and registers in regional Indian scripts such as Telugu, Hindi, and Tamil. These documents are hard to search, archive, or share, and ordinary OCR tools routinely misread cursive strokes, mixed-language terms, and low-quality phone scans. The challenge is to read real-world handwriting reliably and turn it into clean, searchable text without losing meaning.',
  },
  {
    ...DOMAIN,
    id: 'UDB27-AIML-002',
    title: 'Automated Road Pothole & Surface Damage Detector',
    description:
      'Municipal and panchayat maintenance teams are expected to inspect hundreds of kilometres of city and rural roads, but inspections are infrequent and manual reporting is inconsistent. Potholes, cracks, and waterlogging go unrepaired for long periods, causing accidents and vehicle damage, and crews have no reliable way to prioritise which stretches are most dangerous. The challenge is to detect road damage from everyday footage and rank locations by severity so repairs reach the worst spots first.',
  },
  {
    ...DOMAIN,
    id: 'UDB27-AIML-003',
    title: 'Early Dropout Risk Predictor for College Students',
    description:
      'Colleges usually notice that a student is disengaged only after they fail several exams or stop attending altogether, by which point mentoring, counselling, or financial support is far harder to arrange. Attendance registers, assignment submissions, and lab records hold early warning signals, but nobody analyses them in time. The challenge is to turn those scattered records into explainable risk signals that faculty can act on before a student drops out.',
  },
  {
    ...DOMAIN,
    id: 'UDB27-AIML-004',
    title: 'Personalized Skill-Gap & Career Path Recommender',
    description:
      'Undergraduate students often collect online courses at random, unsure which skills match their target roles or build on what they already know. Generic course catalogues overwhelm learners instead of guiding them, so time is wasted on unrelated content. The challenge is to map a student\'s existing coursework, projects, and interests against real job expectations and produce a clear, sequenced learning path they can actually follow.',
  },
  {
    ...DOMAIN,
    id: 'UDB27-AIML-005',
    title: 'Multilingual Voice-to-Text Meeting Summarizer',
    description:
      'Campus clubs, rural cooperatives, and small teams often hold discussions in a mix of English and regional languages, yet minutes are written by hand afterwards and action items get lost. Manual note-taking is slow, inconsistent, and error-prone, especially when several people speak at once. The challenge is to capture such meetings accurately, separate speakers, and surface decisions, owners, and deadlines in a form the team can act on.',
  },
  {
    ...DOMAIN,
    id: 'UDB27-AIML-006',
    title: 'Electricity Demand & Peak-Load Forecaster for Campuses',
    description:
      'Educational campuses see sharp electricity spikes during summer exams, lab sessions, and events, which trigger penalty tariffs and overloaded feeders. Facility managers currently react after the bill arrives because they lack reliable short-term forecasts. The challenge is to predict hourly demand from historical consumption, weather, and the academic calendar so that load can be shifted and peak charges avoided.',
  },
  {
    ...DOMAIN,
    id: 'UDB27-AIML-007',
    title: 'Indian Sign Language to Text & Speech Translator',
    description:
      'Deaf and hard-of-hearing people face daily communication barriers in classrooms, banks, hospitals, and service counters where trained sign language interpreters are rarely available. Existing translation tools mostly target American Sign Language and ignore Indian Sign Language. The challenge is to recognise common ISL gestures and sequences through an ordinary camera and convert them into readable text and natural speech in real time.',
  },
  {
    ...DOMAIN,
    id: 'UDB27-AIML-008',
    title: 'Bias & Fairness Audit Toolkit for Hiring Models',
    description:
      'Automated resume screeners and candidate-scoring models can quietly penalise applicants based on gender, college tier, regional phrasing, or employment gaps. Small organisations deploy such tools without any way to test them for bias, and affected candidates are never told why they were rejected. The challenge is to audit hiring models across demographic groups, explain unfairness in plain language, and point to practical fixes before deployment.',
  },
  {
    ...DOMAIN,
    id: 'UDB27-AIML-009',
    title: 'Smart Waste Segregation Vision Assistant',
    description:
      'Wet waste, dry waste, e-waste, and recyclables are routinely mixed because most people are unsure how to sort packaging, especially composites and unfamiliar items. This increases landfill load and lowers recycling efficiency across campuses and apartments. The challenge is to identify a waste item from a quick photograph, assign it to the correct disposal stream, and give practical local guidance on what to do with it.',
  },
  {
    ...DOMAIN,
    id: 'UDB27-AIML-010',
    title: 'Local-Language Public Notice Simplifier',
    description:
      'Government circulars, scholarship notifications, and legal advisories are written in dense official prose that citizens and first-generation students struggle to interpret. People miss eligibility rules, required documents, and deadlines buried in long paragraphs. The challenge is to condense public notices into clear, plain-language bullet points in regional languages while preserving the facts that matter.',
  },
  {
    ...DOMAIN,
    id: 'UDB27-AIML-011',
    title: 'Automated Answer-Sheet Rubric Evaluation Helper',
    description:
      'Faculty grading hundreds of short descriptive answers face fatigue and inconsistency, especially across multiple sections of the same course. Fully automated grading is too risky to trust, but manual grading is slow. The challenge is to build a human-in-the-loop assistant that matches student answers against an instructor\'s rubric, suggests provisional marks with evidence highlighted, and keeps faculty in full control of the final decision.',
  },
  {
    ...DOMAIN,
    id: 'UDB27-AIML-012',
    title: 'Deepfake Audio & Cloned Voice Detector',
    description:
      'Affordable voice-cloning tools are being abused to impersonate family members, faculty, and executives in phone scams. Ordinary listeners cannot reliably tell synthetic speech from a real voice, and victims often act before thinking. The challenge is to inspect short audio clips for cloning artefacts and unnatural prosody and give a calibrated authenticity signal that warns people in time.',
  },
  {
    ...DOMAIN,
    id: 'UDB27-AIML-013',
    title: 'Intelligent Traffic Signal Timing Optimizer',
    description:
      'Fixed-timer traffic signals hold empty lanes on green while congested approaches back up during rush hour and college dismissal windows, wasting fuel and adding emissions. The timings rarely reflect real lane density. The challenge is to estimate directional traffic from intersection video and adjust signal phase durations dynamically so average waiting time drops.',
  },
  {
    ...DOMAIN,
    id: 'UDB27-AIML-014',
    title: 'Automated Lecture Slide & Transcript Indexer',
    description:
      'Students revising for exams spend hours scrubbing through long recorded lectures to find the exact minute a formula or concept was explained. Video titles reveal nothing about internal topics, and manual note-taking cannot keep up. The challenge is to index slides and transcripts automatically, segment lectures into topic chapters, and let students jump straight to the relevant timestamp from a keyword.',
  },
  {
    ...DOMAIN,
    id: 'UDB27-AIML-015',
    title: 'Food Freshness & Spoilage Visual Estimator',
    description:
      'Hostel messes, grocery vendors, and households throw away edible food too early or eat spoiled produce because they lack reliable visual guidance on freshness. This worsens both food waste and health risk. The challenge is to assess surface cues on common fruits and vegetables from a phone photo, estimate their freshness stage, and advise how long they can still be safely stored.',
  },
  {
    ...DOMAIN,
    id: 'UDB27-AIML-016',
    title: 'Fake Product Review & Bot Pattern Detector',
    description:
      'Shoppers depend heavily on online reviews, but coordinated review farms inflate ratings with templated praise and burst posting patterns that distort purchasing decisions. Genuine buyers cannot tell which ratings are trustworthy. The challenge is to analyse review phrasing, posting timing, and rating anomalies to flag suspicious reviews and produce an adjusted trust score.',
  },
  {
    ...DOMAIN,
    id: 'UDB27-AIML-017',
    title: 'Automated Resume Structure & ATS Clarity Analyzer',
    description:
      'Many capable undergraduates miss interview shortlists because their resumes lack measurable impact, use formatting that applicant-tracking systems cannot parse, or omit keywords that naturally describe their own work. The challenge is to check resume readability and structure, compare content against a target job description, and suggest concrete phrasing improvements without inventing experience.',
  },
  {
    ...DOMAIN,
    id: 'UDB27-AIML-018',
    title: 'Hyperlocal Flood & Waterlogging Risk Forecaster',
    description:
      'Coastal towns and low-lying campus neighbourhoods flood suddenly during intense monsoon spells. District-level alerts are too broad to help commuters and residents plan safe local routes. The challenge is to combine rainfall intensity, elevation, drainage notes, and crowdsourced water-level reports into ward-level waterlogging risk maps that people can act on.',
  },
  {
    ...DOMAIN,
    id: 'UDB27-AIML-019',
    title: 'Automated Lab Equipment Defect Inspection Tool',
    description:
      'Small fabrication workshops and college electronics labs often catch hairline PCB solder defects or chipped tool edges only after a build fails, wasting components and lab hours. Defective samples are rare, so classic supervised training is impractical. The challenge is to learn what normal components look like and flag unexpected scratches, missing pins, or solder bridges with very few defect examples.',
  },
  {
    ...DOMAIN,
    id: 'UDB27-AIML-020',
    title: 'Adaptive Study Schedule & Revision Engine',
    description:
      'Students juggling several semester subjects or competitive exams tend to spend time on topics they already know while neglecting weak areas until the night before. Fixed timetables do not respond to how well a student is actually retaining material. The challenge is to track quiz accuracy, confidence, and upcoming exam dates, then rebalance daily revision tasks for stronger long-term retention.',
  },
] as const;
