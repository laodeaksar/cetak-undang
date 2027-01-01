import * as stylex from '@stylexjs/stylex';
import type { ReactNode } from 'react';
import { componentStyles } from '@/styles/components';

export type StatCardTone = 'default' | 'accent' | 'success' | 'warning' | 'danger';

export interface StatCardProps {
  label: string;
  value: ReactNode;
  sublabel?: ReactNode;
  icon?: ReactNode;
  tone?: StatCardTone;
}

/** Kartu ringkas angka statistik dengan tabular-nums (adaptasi dari laodeaksar/pos). */
export function StatCard({
  label,
  value,
  sublabel,
  icon,
  tone = 'default',
}: StatCardProps) {
  return (
    <div {...stylex.props(componentStyles.statCard)}>
      <div {...stylex.props(componentStyles.statLabelRow)}>
        <p {...stylex.props(componentStyles.statLabel)}>{label}</p>
        {icon}
      </div>
      <div
        {...stylex.props(
          componentStyles.statValue,
          tone === 'accent' && componentStyles.statValueAccent,
          tone === 'success' && componentStyles.statValueSuccess,
          tone === 'warning' && componentStyles.statValueWarning,
          tone === 'danger' && componentStyles.statValueDanger,
        )}
      >
        {value}
      </div>
      {sublabel ? <p {...stylex.props(componentStyles.statSublabel)}>{sublabel}</p> : null}
    </div>
  );
}

/** Kisi responsif untuk deretan StatCard. */
export function StatGrid({ children }: { children: ReactNode }) {
  return <div {...stylex.props(componentStyles.statGrid)}>{children}</div>;
}
