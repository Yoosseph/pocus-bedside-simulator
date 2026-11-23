/** A row of mutually exclusive buttons: options are [value, label] pairs; the chosen one is "on". */
export interface SegmentedProps {
  options: string[][];
  value: string;
  onChange: (v: string) => void;
  /** names the group for screen readers (adds role="group") */
  label?: string;
  className?: string;
}

export function Segmented({ options, value, onChange, label, className = 'scan-seg' }: SegmentedProps) {
  return (
    <div className={className} role={label ? 'group' : undefined} aria-label={label}>
      {options.map(([v, l]) => <button key={v} type="button" className={value === v ? 'on' : ''} aria-pressed={value === v} onClick={() => onChange(v)}>{l}</button>)}
    </div>
  );
}
