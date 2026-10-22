import { formatMonthStamp } from "@/lib/domain/dates";

export function MonthStamp({ date = new Date() }: { date?: Date }) {
  const { month, year } = formatMonthStamp(date);

  return (
    <div
      className="flex size-16 shrink-0 -rotate-6 flex-col items-center justify-center rounded-full border-[1.5px] border-stamp text-stamp"
      aria-hidden="true"
    >
      <span className="font-mono text-[11px] font-medium">{month}</span>
      <span className="my-0.5 h-px w-5 bg-stamp/60" />
      <span className="font-mono text-[11px]">{year}</span>
    </div>
  );
}
