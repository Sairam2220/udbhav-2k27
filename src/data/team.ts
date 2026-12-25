export interface TeamMember {
  id: string;
  /** Replace with member's full name. */
  name: string;
  /** Replace with official EBM designation. */
  designation: string;
  /** Replace with department and year (e.g., IT · IV Year). */
  departmentYear: string;
  /** Set to an imported image or public URL; leave `null` for placeholder portrait. */
  photo: string | null;
  /** Optional contact / social links (hidden when omitted). */
  email?: string;
  linkedin?: string;
}

/**
 * Centralized list of exactly 26 SRKR CSI CLUB Executive Board Members (EBMs).
 * Update each entry directly with verified photo, name, designation, and department/year.
 */
export const EBM_MEMBERS: readonly TeamMember[] = [
  { id: 'ebm-01', name: 'Member Name Placeholder', designation: 'Designation Placeholder', departmentYear: 'Department / Year Placeholder', photo: null },
  { id: 'ebm-02', name: 'Member Name Placeholder', designation: 'Designation Placeholder', departmentYear: 'Department / Year Placeholder', photo: null },
  { id: 'ebm-03', name: 'Member Name Placeholder', designation: 'Designation Placeholder', departmentYear: 'Department / Year Placeholder', photo: null },
  { id: 'ebm-04', name: 'Member Name Placeholder', designation: 'Designation Placeholder', departmentYear: 'Department / Year Placeholder', photo: null },
  { id: 'ebm-05', name: 'Member Name Placeholder', designation: 'Designation Placeholder', departmentYear: 'Department / Year Placeholder', photo: null },
  { id: 'ebm-06', name: 'Member Name Placeholder', designation: 'Designation Placeholder', departmentYear: 'Department / Year Placeholder', photo: null },
  { id: 'ebm-07', name: 'Member Name Placeholder', designation: 'Designation Placeholder', departmentYear: 'Department / Year Placeholder', photo: null },
  { id: 'ebm-08', name: 'Member Name Placeholder', designation: 'Designation Placeholder', departmentYear: 'Department / Year Placeholder', photo: null },
  { id: 'ebm-09', name: 'Member Name Placeholder', designation: 'Designation Placeholder', departmentYear: 'Department / Year Placeholder', photo: null },
  { id: 'ebm-10', name: 'Member Name Placeholder', designation: 'Designation Placeholder', departmentYear: 'Department / Year Placeholder', photo: null },
  { id: 'ebm-11', name: 'Member Name Placeholder', designation: 'Designation Placeholder', departmentYear: 'Department / Year Placeholder', photo: null },
  { id: 'ebm-12', name: 'Member Name Placeholder', designation: 'Designation Placeholder', departmentYear: 'Department / Year Placeholder', photo: null },
  { id: 'ebm-13', name: 'Member Name Placeholder', designation: 'Designation Placeholder', departmentYear: 'Department / Year Placeholder', photo: null },
  { id: 'ebm-14', name: 'Member Name Placeholder', designation: 'Designation Placeholder', departmentYear: 'Department / Year Placeholder', photo: null },
  { id: 'ebm-15', name: 'Member Name Placeholder', designation: 'Designation Placeholder', departmentYear: 'Department / Year Placeholder', photo: null },
  { id: 'ebm-16', name: 'Member Name Placeholder', designation: 'Designation Placeholder', departmentYear: 'Department / Year Placeholder', photo: null },
  { id: 'ebm-17', name: 'Member Name Placeholder', designation: 'Designation Placeholder', departmentYear: 'Department / Year Placeholder', photo: null },
  { id: 'ebm-18', name: 'Member Name Placeholder', designation: 'Designation Placeholder', departmentYear: 'Department / Year Placeholder', photo: null },
  { id: 'ebm-19', name: 'Member Name Placeholder', designation: 'Designation Placeholder', departmentYear: 'Department / Year Placeholder', photo: null },
  { id: 'ebm-20', name: 'Member Name Placeholder', designation: 'Designation Placeholder', departmentYear: 'Department / Year Placeholder', photo: null },
  { id: 'ebm-21', name: 'Member Name Placeholder', designation: 'Designation Placeholder', departmentYear: 'Department / Year Placeholder', photo: null },
  { id: 'ebm-22', name: 'Member Name Placeholder', designation: 'Designation Placeholder', departmentYear: 'Department / Year Placeholder', photo: null },
  { id: 'ebm-23', name: 'Member Name Placeholder', designation: 'Designation Placeholder', departmentYear: 'Department / Year Placeholder', photo: null },
  { id: 'ebm-24', name: 'Member Name Placeholder', designation: 'Designation Placeholder', departmentYear: 'Department / Year Placeholder', photo: null },
  { id: 'ebm-25', name: 'Member Name Placeholder', designation: 'Designation Placeholder', departmentYear: 'Department / Year Placeholder', photo: null },
  { id: 'ebm-26', name: 'Member Name Placeholder', designation: 'Designation Placeholder', departmentYear: 'Department / Year Placeholder', photo: null },
] as const;
