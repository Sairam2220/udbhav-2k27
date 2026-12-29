import {
  BRANCH_OPTIONS,
  COLLEGE_TYPES,
  MEMBER_LABELS,
  TSHIRT_SIZES,
  memberHeading,
  type ErrorMap,
  type MemberInput,
} from "@/lib/registration/data";
import { RadioGroup, SelectField, TextField } from "./FormField";

interface Props {
  member: MemberInput;
  onChange: (patch: Partial<MemberInput>) => void;
  errors: ErrorMap;
  /** Allowed "Year of Study" options (derived from the team leader's year). */
  yearOptions: readonly string[];
  /** Optional hint shown under the Year of Study dropdown. */
  yearHint?: string;
  /** AVENGER-1 heading includes "(Team Leader Name)" */
  isLeader?: boolean;
}

const COLLEGE_CHOICES = COLLEGE_TYPES.map((c) => ({ value: c, label: c }));

/**
 * One AVENGER block. CRITICAL: ONLY AVENGER-1 renders the WhatsApp and
 * alternate mobile number fields. AVENGER-2..6 have no mobile fields at all.
 */
export function MemberFormSection({
  member,
  onChange,
  errors,
  yearOptions,
  yearHint,
  isLeader = false,
}: Props) {
  const n = member.memberNumber;
  const p = `m${n}`;

  return (
    <div
      data-member={n}
      className="rounded-2xl border border-emerald-400/14 bg-[#052419]/55 p-5 sm:p-6"
    >
      <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-display text-lg font-semibold tracking-tight text-sage-bright">
          {isLeader
            ? memberHeading(1, member.fullName || "Team Leader Name")
            : (MEMBER_LABELS[n - 1] ?? `AVENGER-${n}`)}
        </h3>
        {isLeader ? (
          <span className="rounded-full border border-emerald-400/30 bg-emerald-500/10 px-3 py-1 font-mono text-[10px] tracking-[0.16em] text-emerald-200 uppercase">
            Team Leader
          </span>
        ) : null}
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <TextField
          id={`${p}-fullName`}
          label="Full Name"
          value={member.fullName}
          onChange={(v) => onChange({ fullName: v })}
          error={errors[`${p}.fullName`]}
          placeholder="Enter full name"
          autoComplete="name"
          required
          className="sm:col-span-2"
        />
        <SelectField
          id={`${p}-year`}
          label="Year of Study"
          value={member.yearOfStudy}
          onChange={(v) => onChange({ yearOfStudy: v })}
          options={yearOptions}
          error={errors[`${p}.yearOfStudy`]}
          hint={yearHint}
          required
        />
        <SelectField
          id={`${p}-branch`}
          label="Branch"
          value={member.branch}
          onChange={(v) => onChange({ branch: v })}
          options={BRANCH_OPTIONS}
          error={errors[`${p}.branch`]}
          required
        />
        <TextField
          id={`${p}-regno`}
          label="Registration Number"
          value={member.registrationNumber}
          onChange={(v) => onChange({ registrationNumber: v })}
          error={errors[`${p}.registrationNumber`]}
          placeholder="e.g. 23B01A0501"
          required
        />
        <TextField
          id={`${p}-email`}
          label="Email Address"
          type="email"
          inputMode="email"
          value={member.email}
          onChange={(v) => onChange({ email: v })}
          error={errors[`${p}.email`]}
          placeholder="name@example.com"
          autoComplete="email"
          required
        />
        <SelectField
          id={`${p}-tshirt`}
          label="T-Shirt Size"
          value={member.tshirtSize}
          onChange={(v) => onChange({ tshirtSize: v })}
          options={TSHIRT_SIZES}
          placeholder="Select T-Shirt Size"
          error={errors[`${p}.tshirtSize`]}
          required
        />
        <RadioGroup
          label="College"
          value={member.collegeType}
          onChange={(v) => onChange({ collegeType: v })}
          options={COLLEGE_CHOICES}
          error={errors[`${p}.collegeType`]}
        />
        {member.collegeType === "Other" ? (
          <TextField
            id={`${p}-collegeName`}
            label="College Name"
            value={member.collegeName}
            onChange={(v) => onChange({ collegeName: v })}
            error={errors[`${p}.collegeName`]}
            placeholder="Enter your college name"
            required
          />
        ) : null}

        {/* CRITICAL: ONLY AVENGER-1 has mobile number fields. */}
        {isLeader ? (
          <>
            <TextField
              id={`${p}-whatsapp`}
              label="WhatsApp Mobile Number"
              type="tel"
              inputMode="tel"
              value={member.whatsappMobileNumber ?? ""}
              onChange={(v) => onChange({ whatsappMobileNumber: v })}
              error={errors[`${p}.whatsappMobileNumber`]}
              placeholder="10-digit mobile number"
              autoComplete="tel"
              required
            />
            <TextField
              id={`${p}-alternate`}
              label="Alternate Mobile Number"
              type="tel"
              inputMode="tel"
              value={member.alternateMobileNumber ?? ""}
              onChange={(v) => onChange({ alternateMobileNumber: v })}
              error={errors[`${p}.alternateMobileNumber`]}
              placeholder="10-digit mobile number"
              required
            />
          </>
        ) : null}
      </div>
    </div>
  );
}
