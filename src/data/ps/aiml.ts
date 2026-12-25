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
      'Students and local government offices often rely on handwritten notes in regional Indian scripts such as Telugu, Hindi, or Tamil, which are difficult to search, archive, or share digitally. Standard OCR tools frequently misread cursive strokes, mixed-language terms, and poor phone scans.',
    objective:
      'Build a document-processing solution that enhances scanned handwritten pages, accurately extracts regional and mixed-script text, and exports structured, searchable digital notes.',
    suggestedTech: ['Python', 'OpenCV', 'Transformer OCR', 'FastAPI'],
    difficulty: 'Intermediate',
  },
  {
    ...DOMAIN,
    id: 'UDB27-AIML-002',
    title: 'Automated Road Pothole & Surface Damage Detector',
    description:
      'Municipal maintenance teams struggle to inspect hundreds of kilometers of city and rural roads regularly, leading to delayed repairs and avoidable accidents. Manual reporting is inconsistent and lacks exact severity prioritization.',
    objective:
      'Create a vision-based system that analyzes dashcam or smartphone video frames to detect potholes, cracks, and waterlogging, estimates damage severity, and maps prioritized hotspots for repair crews.',
    suggestedTech: ['YOLO', 'OpenCV', 'PyTorch', 'Geospatial Mapping'],
    difficulty: 'Intermediate',
  },
  {
    ...DOMAIN,
    id: 'UDB27-AIML-003',
    title: 'Early Dropout Risk Predictor for College Students',
    description:
      'Academic institutions often notice disengagement only after students fail multiple exams or stop attending classes altogether. By then, timely mentoring and financial or academic intervention are much harder to arrange.',
    objective:
      'Design a responsible predictive model that analyzes anonymized attendance, assignment trends, and lab participation to flag at-risk learners early with clear, explainable contributing factors for faculty counselors.',
    suggestedTech: ['Scikit-learn', 'SHAP', 'Pandas', 'Web Dashboard'],
    difficulty: 'Beginner',
  },
  {
    ...DOMAIN,
    id: 'UDB27-AIML-004',
    title: 'Personalized Skill-Gap & Career Path Recommender',
    description:
      'Undergraduate students frequently take scattered online courses without knowing which skills align with their target industry roles or current strengths. Generic course catalogs overwhelm learners instead of guiding them.',
    objective:
      'Develop an intelligent recommendation engine that maps a student’s existing coursework, projects, and interests against evolving role expectations to generate a sequenced, achievable learning roadmap.',
    suggestedTech: ['Sentence Embeddings', 'Python', 'React', 'PostgreSQL'],
    difficulty: 'Beginner',
  },
  {
    ...DOMAIN,
    id: 'UDB27-AIML-005',
    title: 'Multilingual Voice-to-Text Meeting Summarizer',
    description:
      'Campus clubs, rural cooperatives, and small teams often discuss action items in a blend of English and regional languages. Capturing minutes manually is time-consuming and leads to missed deadlines.',
    objective:
      'Build an audio intelligence tool that transcribes code-switched speech, identifies distinct speakers, highlights decisions and action items, and produces concise summaries with assigned owners.',
    suggestedTech: ['Whisper', 'Pyannote', 'NLP Summarization'],
    difficulty: 'Intermediate',
  },
  {
    ...DOMAIN,
    id: 'UDB27-AIML-006',
    title: 'Electricity Demand & Peak-Load Forecaster for Campuses',
    description:
      'Educational campuses experience sudden energy spikes during summer exams, labs, and events, leading to penalty tariffs and overloaded feeders. Facility managers lack reliable short-term forecasts to balance usage.',
    objective:
      'Create a time-series forecasting solution that combines historical consumption, weather forecasts, and academic calendar patterns to predict hourly demand and suggest peak-shaving schedules.',
    suggestedTech: ['Prophet', 'XGBoost', 'Time-Series Analysis'],
    difficulty: 'Intermediate',
  },
  {
    ...DOMAIN,
    id: 'UDB27-AIML-007',
    title: 'Indian Sign Language to Text & Speech Translator',
    description:
      'Hearing-impaired individuals face communication barriers in classrooms, banks, and service counters where trained sign language interpreters are rarely available. Existing tools focus largely on American Sign Language rather than Indian Sign Language.',
    objective:
      'Develop a real-time computer vision system that recognizes common Indian Sign Language gestures and sequences via a standard camera and converts them into readable text and natural spoken output.',
    suggestedTech: ['MediaPipe', 'TensorFlow', 'Text-to-Speech'],
    difficulty: 'Intermediate',
  },
  {
    ...DOMAIN,
    id: 'UDB27-AIML-008',
    title: 'Bias & Fairness Audit Toolkit for Hiring Models',
    description:
      'Automated resume screeners and scoring models can inadvertently penalize candidates based on gender, college tier, regional phrasing, or employment gaps. Small organizations rarely have tools to audit models before deployment.',
    objective:
      'Build a responsible AI auditing tool that tests tabular or text classification models across demographic slices, surfaces fairness metrics in plain language, and suggests practical mitigation steps.',
    suggestedTech: ['Fairlearn', 'Python', 'Plotly', 'SHAP'],
    difficulty: 'Advanced',
  },
  {
    ...DOMAIN,
    id: 'UDB27-AIML-009',
    title: 'Smart Waste Segregation Vision Assistant',
    description:
      'Improper disposal of wet, dry, e-waste, and recyclable materials increases landfill load and reduces recycling efficiency across campuses and residential apartments. Most users are unsure how to sort mixed packaging.',
    objective:
      'Design a lightweight image classification solution that identifies waste items from a quick photo, assigns the correct disposal category, and offers practical local recycling guidance.',
    suggestedTech: ['MobileNet', 'TensorFlow Lite', 'PWA'],
    difficulty: 'Beginner',
  },
  {
    ...DOMAIN,
    id: 'UDB27-AIML-010',
    title: 'Local-Language Public Notice Simplifier',
    description:
      'Government circulars, scholarship notifications, and legal advisories are often written in dense official prose that citizens and first-generation students find difficult to interpret quickly.',
    objective:
      'Create an NLP tool that condenses complex public notices into plain-language bullet points in regional languages, highlighting eligibility criteria, required documents, and critical deadlines.',
    suggestedTech: ['Multilingual NLP', 'Python', 'Web App'],
    difficulty: 'Beginner',
  },
  {
    ...DOMAIN,
    id: 'UDB27-AIML-011',
    title: 'Automated Answer-Sheet Rubric Evaluation Helper',
    description:
      'Faculty evaluating hundreds of short descriptive answers face fatigue and grading inconsistency, especially across multiple sections of the same course. Fully automated grading is risky without human oversight.',
    objective:
      'Build a human-in-the-loop grading assistant that maps student responses against an instructor-defined rubric, suggests provisional marks with highlighted evidence sentences, and lets faculty override effortlessly.',
    suggestedTech: ['Semantic Similarity', 'NLP', 'React'],
    difficulty: 'Intermediate',
  },
  {
    ...DOMAIN,
    id: 'UDB27-AIML-012',
    title: 'Deepfake Audio & Cloned Voice Detector',
    description:
      'Affordable voice-cloning tools are increasingly abused to impersonate family members, faculty, or executives during phone scams. Ordinary listeners struggle to tell synthetic speech apart from authentic calls.',
    objective:
      'Develop an audio classification model that inspects short voice clips for spectral artifacts and unnatural prosody, outputting a calibrated authenticity risk score with clear caution cues.',
    suggestedTech: ['Librosa', 'PyTorch', 'Spectrogram CNN'],
    difficulty: 'Advanced',
  },
  {
    ...DOMAIN,
    id: 'UDB27-AIML-013',
    title: 'Intelligent Traffic Signal Timing Optimizer',
    description:
      'Fixed-timer traffic lights leave empty lanes waiting on green while congested approaches back up during rush hour and college dismissal windows, increasing fuel waste and emissions.',
    objective:
      'Design a computer vision and optimization system that counts directional lane density from intersection video feeds and recommends adaptive signal phase durations to minimize average wait times.',
    suggestedTech: ['YOLO', 'SUMO Simulator', 'Reinforcement Learning'],
    difficulty: 'Advanced',
  },
  {
    ...DOMAIN,
    id: 'UDB27-AIML-014',
    title: 'Automated Lecture Slide & Transcript Indexer',
    description:
      'Students revising before exams spend hours scrubbing through long recorded lectures to locate the exact minute a formula or concept was explained. Basic video titles do not reveal internal topics.',
    objective:
      'Create a multimodal indexing tool that extracts slide frames and transcripts from recorded classes, automatically segments chapters by topic, and enables instant keyword-to-timestamp search.',
    suggestedTech: ['ASR', 'OCR', 'Vector Search'],
    difficulty: 'Intermediate',
  },
  {
    ...DOMAIN,
    id: 'UDB27-AIML-015',
    title: 'Food Freshness & Spoilage Visual Estimator',
    description:
      'Hostel messes, grocery vendors, and households discard edible food too early or consume spoiled produce due to lack of reliable visual inspection guidance, worsening food waste and health risks.',
    objective:
      'Build a mobile-friendly computer vision model trained to assess surface cues across common fruits and vegetables, estimating relative freshness stage and remaining safe storage guidance.',
    suggestedTech: ['EfficientNet', 'TensorFlow Lite', 'Flutter'],
    difficulty: 'Beginner',
  },
  {
    ...DOMAIN,
    id: 'UDB27-AIML-016',
    title: 'Fake Product Review & Bot Pattern Detector',
    description:
      'Students and consumers rely heavily on online product and service reviews, yet coordinated review farms inflate ratings using templated praise and burst posting patterns that distort purchasing decisions.',
    objective:
      'Develop an NLP and behavioral analysis tool that evaluates review phrasing, burst timing, and rating anomalies to highlight suspicious reviews and calculate an adjusted trust score.',
    suggestedTech: ['NLP', 'Scikit-learn', 'Browser Extension'],
    difficulty: 'Intermediate',
  },
  {
    ...DOMAIN,
    id: 'UDB27-AIML-017',
    title: 'Automated Resume Structure & ATS Clarity Analyzer',
    description:
      'Many capable undergraduates miss interview shortlists because their resumes lack measurable impact statements, contain formatting issues unreadable by parsers, or omit domain keywords naturally present in their work.',
    objective:
      'Build an explainable document analyzer that checks parser readability, evaluates section clarity against a chosen job description, and recommends concrete phrasing improvements without fabricating experience.',
    suggestedTech: ['spaCy', 'PDF Parsing', 'TypeScript'],
    difficulty: 'Beginner',
  },
  {
    ...DOMAIN,
    id: 'UDB27-AIML-018',
    title: 'Hyperlocal Flood & Waterlogging Risk Forecaster',
    description:
      'Coastal towns and low-lying campus neighborhoods experience sudden street flooding during intense monsoons. Official district alerts are often too broad to help commuters plan safe local routes.',
    objective:
      'Create a predictive model combining rainfall intensity, elevation data, drainage capacity notes, and crowdsourced water-level reports to generate ward-level waterlogging risk maps.',
    suggestedTech: ['LightGBM', 'GIS', 'Leaflet'],
    difficulty: 'Intermediate',
  },
  {
    ...DOMAIN,
    id: 'UDB27-AIML-019',
    title: 'Automated Lab Equipment Defect Inspection Tool',
    description:
      'Small fabrication workshops and college electronics labs often detect hairline PCB solder defects or broken tool edges only after assembly failure, wasting components and lab hours.',
    objective:
      'Design a visual anomaly detection system trained primarily on normal component images so it can highlight unexpected scratches, missing pins, or solder bridges even with limited defect samples.',
    suggestedTech: ['Autoencoders', 'PatchCore', 'OpenCV'],
    difficulty: 'Advanced',
  },
  {
    ...DOMAIN,
    id: 'UDB27-AIML-020',
    title: 'Adaptive Study Schedule & Revision Engine',
    description:
      'Students preparing for multiple semester subjects or competitive exams frequently misallocate study hours toward familiar topics while neglecting weak concepts until the night before exams.',
    objective:
      'Build a spaced-repetition scheduling engine that tracks quiz accuracy, response confidence, and exam dates to dynamically rebalance daily revision tasks for stronger long-term retention.',
    suggestedTech: ['Python', 'FSRS Algorithm', 'React'],
    difficulty: 'Beginner',
  },
] as const;
