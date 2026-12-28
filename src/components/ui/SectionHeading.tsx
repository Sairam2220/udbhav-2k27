import type { ReactNode } from "react";

interface SectionHeadingProps {
  eyebrow?: string;
  title: string;
  description?: string;
  align?: "left" | "center";
  action?: ReactNode;
}

export function SectionHeading({
  eyebrow,
  title,
  description,
  align = "left",
  action,
}: SectionHeadingProps) {
  const isCenter = align === "center";

  return (
    <div
      className={`flex flex-col gap-5 ${
        isCenter
          ? "mx-auto max-w-2xl items-center text-center"
          : "sm:flex-row sm:items-end sm:justify-between"
      }`}
    >
      <div className={isCenter ? "flex flex-col items-center" : "max-w-2xl"}>
        {eyebrow ? (
          <p className="mb-3 font-mono text-xs font-medium tracking-[0.22em] text-emerald-300 uppercase">
            {eyebrow}
          </p>
        ) : null}
        <h2 className="font-display text-3xl font-bold tracking-tight text-balance text-white sm:text-4xl lg:text-[2.65rem] lg:leading-[1.12]">
          {title}
        </h2>
        {description ? (
          <p className="mt-4 text-base leading-relaxed text-sage-bright/85 sm:text-[1.03rem]">
            {description}
          </p>
        ) : null}
      </div>
      {action && !isCenter ? <div className="shrink-0">{action}</div> : null}
      {action && isCenter ? <div className="mt-2">{action}</div> : null}
    </div>
  );
}
