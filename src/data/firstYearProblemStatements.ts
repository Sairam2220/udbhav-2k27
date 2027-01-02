/**
 * UDBHAV 2K27 — First Year UI-Based Innovation Challenge
 * ------------------------------------------------------------------
 * The fifth domain.
 * Exclusively for first-year students, with its own independent
 * problem statement dataset and IDs (UDB27-FY-001 … UDB27-FY-020).
 *
 * These records are kept apart from the four technical domains and their 80
 * problem statements.
 */

/**
 * First Year problem statement shape.
 * Deliberately limited to the publicly displayed fields:
 * ID, Title and Problem Description.
 */
export interface FirstYearProblemStatement {
  id: string;
  title: string;
  description: string;
}

/** Category metadata for the separate First Year UI-Based Innovation Challenge. */
export const FIRST_YEAR_CATEGORY = {
  code: "FIRST YEAR",
  name: "First Year – UI-Based Innovation Challenge",
  shortName: "UI-Based Innovation Challenge",
  audience: "First-Year Students Only",
  tagline: "Exclusively for first-year students.",
  description:
    "An exclusive innovation challenge for first-year students to showcase their creativity, innovative thinking and UI design skills by addressing real-world problems through intuitive digital experiences.",
} as const;

export const FIRST_YEAR_PROBLEM_STATEMENTS: readonly FirstYearProblemStatement[] =
  [
    {
      id: "UDB27-FY-001",
      title: "Smart Campus Companion",
      description:
        "Students need an easy way to locate classrooms, laboratories, departments and other campus facilities. Design a user-friendly digital platform that helps students discover campus locations, understand available facilities and navigate the campus without confusion.",
    },
    {
      id: "UDB27-FY-002",
      title: "Student Lost and Found Portal",
      description:
        "Students frequently lose ID cards, books, bags and personal belongings on campus. Design a centralized platform where students can report missing items, browse found belongings and connect with the appropriate person to recover them.",
    },
    {
      id: "UDB27-FY-003",
      title: "Digital Notice Board",
      description:
        "Important college announcements, event updates, academic deadlines and competition information are often scattered across different communication channels. Design a digital notice board that organizes these updates and presents relevant information clearly to students.",
    },
    {
      id: "UDB27-FY-004",
      title: "Campus Club Discovery Platform",
      description:
        "New students often struggle to discover college clubs, understand their activities and find opportunities to participate. Design an interactive platform that showcases campus clubs, their events, achievements and membership opportunities.",
    },
    {
      id: "UDB27-FY-005",
      title: "Smart Classroom Availability",
      description:
        "Students and faculty may find it difficult to identify available classrooms, laboratories and seminar halls. Design an interface that presents room availability and facility information in a clear and organized manner.",
    },
    {
      id: "UDB27-FY-006",
      title: "Personal Health Reminder",
      description:
        "Students often neglect basic wellness habits due to busy academic schedules. Design a personal wellness platform that helps users track water intake, medicine reminders, exercise routines and daily health habits.",
    },
    {
      id: "UDB27-FY-007",
      title: "Emergency Help Connect",
      description:
        "During emergencies, students may struggle to find the correct support contacts quickly. Design a platform that provides easy access to campus security, medical assistance, emergency contacts and essential help information.",
    },
    {
      id: "UDB27-FY-008",
      title: "Women's Safety Companion",
      description:
        "Women may face difficulties accessing reliable safety resources while travelling or moving through unfamiliar places. Design a safety-focused platform that provides emergency contacts, trusted contacts and useful safety information through a simple interface.",
    },
    {
      id: "UDB27-FY-009",
      title: "Blood Donor Connect",
      description:
        "Finding suitable blood donors during urgent situations can be challenging. Design a platform that helps users discover blood donors based on blood group and location, and provides an organized way to connect with them.",
    },
    {
      id: "UDB27-FY-010",
      title: "Mental Wellness Support Space",
      description:
        "Students experiencing academic pressure and personal stress may not know where to find appropriate support resources. Design a friendly digital platform that provides mental wellness awareness, helpful resources and access to support services.",
    },
    {
      id: "UDB27-FY-011",
      title: "Smart Plant Care Guide",
      description:
        "People often struggle to understand the care requirements of different plants. Design an interactive platform that presents plant information, watering requirements, sunlight needs and basic plant-care guidance.",
    },
    {
      id: "UDB27-FY-012",
      title: "Waste Segregation Assistant",
      description:
        "Many people find it difficult to distinguish between wet waste, dry waste and recyclable materials. Design an interactive platform that helps users understand waste categories and learn appropriate disposal practices.",
    },
    {
      id: "UDB27-FY-013",
      title: "Water Conservation Tracker",
      description:
        "Households and communities often lack awareness of their daily water consumption. Design a platform that helps users monitor water usage, identify wastage and understand practical water conservation habits.",
    },
    {
      id: "UDB27-FY-014",
      title: "Local Farmer Connect",
      description:
        "Local farmers may struggle to showcase their agricultural products directly to nearby customers. Design a digital marketplace interface that allows farmers to display products, availability and basic product information.",
    },
    {
      id: "UDB27-FY-015",
      title: "Green Campus Initiative",
      description:
        "Students need better ways to participate in and track environmental activities within their institutions. Design a platform that showcases tree plantation drives, cleanliness activities, recycling initiatives and campus sustainability progress.",
    },
    {
      id: "UDB27-FY-016",
      title: "Public Transport Companion",
      description:
        "Students travelling through public transportation may struggle to find relevant route, stop and timing information. Design a travel assistance platform that organizes bus routes, stops and essential transport information.",
    },
    {
      id: "UDB27-FY-017",
      title: "Community Help Exchange",
      description:
        "Useful items such as books, clothes and study materials often remain unused while others need them. Design a community platform that helps people donate, exchange and discover reusable items.",
    },
    {
      id: "UDB27-FY-018",
      title: "Smart Queue Management",
      description:
        "Long queues at college canteens, administrative offices and service counters can waste students' valuable time. Design an interface that displays queue information, estimated waiting details and service counter status.",
    },
    {
      id: "UDB27-FY-019",
      title: "Accessible Campus Navigation",
      description:
        "People with mobility difficulties and visually impaired students may face challenges navigating campus facilities. Design an inclusive navigation interface that highlights accessible routes, important facilities and useful accessibility information.",
    },
    {
      id: "UDB27-FY-020",
      title: "Local Event Discovery",
      description:
        "Students may miss educational workshops, competitions, cultural activities and community events due to scattered information. Design a platform that organizes nearby events and helps students discover relevant participation opportunities.",
    },
  ] as const;

export function getFirstYearProblemStatementById(
  psId: string | undefined,
): FirstYearProblemStatement | undefined {
  if (!psId) return undefined;
  const normalized = psId.trim().toUpperCase();
  return FIRST_YEAR_PROBLEM_STATEMENTS.find(
    (ps) => ps.id.toUpperCase() === normalized,
  );
}
