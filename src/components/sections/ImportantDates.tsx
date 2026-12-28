import { IMPORTANT_DATES } from "@/data/importantDates";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { useReveal } from "@/hooks/useReveal";

/**
 * Important Dates table. On phones each row stacks into one block; the explicit
 * roles keep it a table for screen readers when CSS changes the display.
 */
export function ImportantDates() {
  const { ref, isVisible } = useReveal<HTMLElement>(0.05);
  const cell = "block px-5 md:table-cell md:px-7 md:py-6 md:align-top";

  return (
    <section
      ref={ref}
      id="important-dates"
      className="surface-mist relative scroll-mt-16 overflow-hidden py-16 sm:scroll-mt-20 sm:py-24"
    >
      <div
        className={`reveal relative mx-auto max-w-6xl px-5 sm:px-8 lg:px-10 ${
          isVisible ? "is-visible" : ""
        }`}
      >
        <SectionHeading title="Important Dates" align="center" />

        <div className="mt-10 overflow-hidden rounded-2xl border border-emerald-300/30 bg-[#06251b]/85 shadow-[0_24px_60px_-30px_rgba(0,0,0,0.8)] sm:mt-12">
          <table
            role="table"
            aria-label="Important Dates"
            className="block w-full text-left md:table"
          >
            <thead
              role="rowgroup"
              className="sr-only md:not-sr-only md:table-header-group"
            >
              <tr role="row" className="bg-emerald-400 text-emerald-950">
                {["Event", "Date", "Description"].map((heading, i) => (
                  <th
                    key={heading}
                    role="columnheader"
                    scope="col"
                    className={`px-7 py-4 font-display text-base font-bold ${["w-[30%]", "w-[26%]", ""][i]}`}
                  >
                    {heading}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody role="rowgroup" className="block md:table-row-group">
              {IMPORTANT_DATES.map((row) => (
                <tr
                  key={row.event}
                  role="row"
                  className={`block border-t border-emerald-300/20 py-6 first:border-t-0 md:table-row md:py-0 ${
                    row.highlight ? "bg-emerald-400/12" : ""
                  }`}
                >
                  <th
                    role="rowheader"
                    scope="row"
                    className={`${cell} font-display text-lg leading-snug font-semibold text-white`}
                  >
                    {row.event}
                  </th>
                  <td
                    role="cell"
                    className={`${cell} pt-2 font-display text-lg leading-snug font-bold ${
                      row.highlight ? "text-emerald-300" : "text-emerald-100"
                    }`}
                  >
                    {row.date}
                  </td>
                  <td
                    role="cell"
                    className={`${cell} pt-3 text-[15px] leading-relaxed text-sage-bright/90`}
                  >
                    {row.description}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
