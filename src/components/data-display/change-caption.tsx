import { RATES_UNAVAILABLE, percentChange } from '@/utils/formatters';

interface ChangeCaptionProps {
  value: number | null;
  previous: number | null;
  /** Label for the comparison period, e.g. "November 2026". */
  previousLabel: string;
  /** True when a lower value is the good outcome (e.g. expenses). */
  goodWhenDown?: boolean;
}

export const ChangeCaption = ({ value, previous, previousLabel, goodWhenDown = false }: ChangeCaptionProps) => {
  const change = percentChange(value, previous);
  if (change === null) {
    return <p className="mt-1 text-caption text-muted">{previous === 0 ? `No comparison for ${previousLabel}` : RATES_UNAVAILABLE}</p>;
  }
  const favorable = goodWhenDown ? change < 0 : change > 0;
  const tone = change === 0 ? 'text-muted' : favorable ? 'text-success-foreground' : 'text-error-foreground';
  return (
    <p className={`mt-1 text-caption ${tone}`}>
      {change > 0 ? '+' : ''}
      {change.toFixed(0)}% vs {previousLabel}
    </p>
  );
};
