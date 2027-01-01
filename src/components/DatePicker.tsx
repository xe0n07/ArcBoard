import { format, isValid, parseISO } from 'date-fns';
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { DayPicker } from 'react-day-picker';

interface DatePickerProps {
  value: string; // YYYY-MM-DD
  onChange: (nextIso: string) => void;
  ariaLabel?: string;
  compact?: boolean;
  className?: string;
}

function parseDateValue(value: string): Date | undefined {
  if (!value) return undefined;
  const parsed = parseISO(value);
  return isValid(parsed) ? parsed : undefined;
}

/**
 * Editorial monochrome calendar popover powered by react-day-picker
 * styled to match ArcBoard's crisp hairline studio aesthetic in light & dark mode.
 */
export function DatePicker({
  value,
  onChange,
  ariaLabel = 'Pick date',
  compact = false,
  className = '',
}: DatePickerProps) {
  const [open, setOpen] = useState(false);
  const [alignRight, setAlignRight] = useState(false);
  const [openAbove, setOpenAbove] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const selectedDate = useMemo(() => parseDateValue(value), [value]);
  const [month, setMonth] = useState<Date>(
    () => selectedDate || new Date(2027, 0, 1)
  );

  useEffect(() => {
    if (selectedDate && open) {
      setMonth(selectedDate);
    }
  }, [open, selectedDate]);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [open]);

  const toggleOpen = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!open && containerRef.current) {
      const rect = containerRef.current.getBoundingClientRect();
      setAlignRight(rect.left + 290 > window.innerWidth - 12);
      setOpenAbove(rect.bottom + 320 > window.innerHeight && rect.top > 320);
    }
    setOpen((prev) => !prev);
  };

  const displayLabel = selectedDate ? format(selectedDate, 'dd-MM-yyyy') : 'Pick date';

  return (
    <div
      ref={containerRef}
      onClick={(e) => e.stopPropagation()}
      className={`relative inline-block ${className}`}
    >
      <button
        type="button"
        onClick={toggleOpen}
        aria-label={ariaLabel}
        aria-expanded={open}
        className={`inline-flex w-full items-center justify-between gap-2 border border-zinc-950/15 bg-white font-mono text-zinc-900 tabular-nums transition hover:border-zinc-950 dark:border-zinc-700 dark:bg-[#141311] dark:text-[#f5f2ec] dark:hover:border-[#f5f2ec] ${
          compact ? 'px-2 py-0.5 text-[11px]' : 'px-3 py-2 text-xs'
        }`}
      >
        <span className="truncate">{displayLabel}</span>
        <CalendarIcon className={`${compact ? 'h-3 w-3' : 'h-3.5 w-3.5'} shrink-0 text-amber-600 dark:text-amber-400`} />
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Choose target date"
          className={`arc-datepicker-popover absolute z-50 w-[274px] border border-zinc-950/20 bg-white p-3 shadow-[0_24px_48px_-16px_rgba(0,0,0,0.34)] dark:border-zinc-600 dark:bg-[#1b1916] ${
            alignRight ? 'right-0' : 'left-0'
          } ${openAbove ? 'bottom-full mb-1.5' : 'top-full mt-1.5'}`}
        >
          <DayPicker
            mode="single"
            selected={selectedDate}
            month={month}
            onMonthChange={setMonth}
            captionLayout="dropdown"
            startMonth={new Date(2025, 0)}
            endMonth={new Date(2035, 11)}
            onSelect={(day) => {
              if (!day) return;
              onChange(format(day, 'yyyy-MM-dd'));
              setOpen(false);
            }}
            components={{
              Chevron: ({ orientation }) =>
                orientation === 'left' ? (
                  <ChevronLeft className="h-3.5 w-3.5" />
                ) : (
                  <ChevronRight className="h-3.5 w-3.5" />
                ),
            }}
            classNames={{
              root: 'arc-rdp',
              months: 'relative flex flex-col',
              month: 'space-y-2',
              month_caption: 'flex items-center justify-center px-7 pb-1',
              caption_label: 'hidden',
              dropdowns: 'flex items-center gap-1.5',
              dropdown_root: 'relative inline-flex items-center',
              dropdown:
                'border border-zinc-950/15 bg-[#fafaf8] px-1.5 py-0.5 font-mono text-[11px] font-semibold text-zinc-950 outline-none hover:border-zinc-950 dark:border-zinc-700 dark:bg-[#121110] dark:text-[#f5f2ec]',
              nav: 'pointer-events-none absolute inset-x-0 top-0 flex items-center justify-between',
              button_previous:
                'pointer-events-auto flex h-6 w-6 items-center justify-center border border-zinc-950/15 bg-white text-zinc-700 transition hover:bg-zinc-950 hover:text-white dark:border-zinc-700 dark:bg-[#121110] dark:text-zinc-200 dark:hover:bg-[#f5f2ec] dark:hover:text-[#141311]',
              button_next:
                'pointer-events-auto flex h-6 w-6 items-center justify-center border border-zinc-950/15 bg-white text-zinc-700 transition hover:bg-zinc-950 hover:text-white dark:border-zinc-700 dark:bg-[#121110] dark:text-zinc-200 dark:hover:bg-[#f5f2ec] dark:hover:text-[#141311]',
              month_grid: 'w-full border-collapse',
              weekdays: 'grid grid-cols-7 text-center',
              weekday:
                'pb-1 font-mono text-[9.5px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400',
              weeks: 'space-y-0.5',
              week: 'grid grid-cols-7',
              day: 'flex items-center justify-center p-0',
              day_button:
                'flex h-8 w-8 items-center justify-center font-mono text-[11px] font-medium tabular-nums text-zinc-800 transition hover:bg-zinc-950/10 dark:text-zinc-200 dark:hover:bg-white/10',
              selected:
                '[&>button]:bg-zinc-950 [&>button]:font-bold [&>button]:text-white [&>button]:hover:bg-zinc-900 dark:[&>button]:bg-[#f5f2ec] dark:[&>button]:text-[#141311] dark:[&>button]:hover:bg-white',
              today:
                '[&>button]:ring-1 [&>button]:ring-amber-500/80 [&>button]:ring-inset',
              outside: '[&>button]:text-zinc-400/60 dark:[&>button]:text-zinc-600',
              disabled: '[&>button]:opacity-35',
            }}
          />

          <div className="mt-2 flex items-center justify-between border-t border-zinc-950/10 pt-2 dark:border-zinc-800">
            <button
              type="button"
              onClick={() => {
                const target = new Date(2027, 11, 31);
                setMonth(target);
                onChange('2027-12-31');
                setOpen(false);
              }}
              className="font-mono text-[10px] font-semibold text-amber-700 underline decoration-amber-500/50 underline-offset-2 hover:text-amber-900 dark:text-amber-400 dark:hover:text-amber-200"
            >
              Dec 31, 2027
            </button>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="font-mono text-[10px] font-semibold text-zinc-500 hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-white"
            >
              Close
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
