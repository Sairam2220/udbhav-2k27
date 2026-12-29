import { IMPORTANT_DATES } from "@/data/importantDates";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import { ROUTES } from "@/constants/routes";

/**
 * Important Dates, opened from the navbar. On phones each row stacks into one block; the explicit
 * roles keep it a table for screen readers when CSS changes the display.
 */
export function ImportantDatesPage() {
  const cell = "block px-5 md:table-cell md:px-7 md:py-6 md:align-top";

  return (
    <section className="flex-1 pt-14 pb-20 sm:pt-20 sm:pb-28">
      <div className="mx-auto w-full max-w-6xl px-5 sm:px-8">
        <Breadcrumbs
          items={[
            { label: "Home", to: ROUTES.HOME },
            { label: "Important Dates" },
          ]}
        />
        <h1 className="font-display text-4xl font-bold tracking-tight text-white sm:text-5xl">
          Important Dates
        </h1>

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
