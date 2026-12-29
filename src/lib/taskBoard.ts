/** Hackathon Task Board values. The server checks the same lists. */
export const TASK_STATUSES = {
  not_started: "Not Started",
  in_progress: "In Progress",
  completed: "Completed",
  blocked: "Blocked",
} as const;
export type TeamTaskStatus = keyof typeof TASK_STATUSES;

export const TASK_PRIORITIES = {
  low: "Low",
  medium: "Medium",
  high: "High",
  urgent: "Urgent",
} as const;
export type TaskPriority = keyof typeof TASK_PRIORITIES;
