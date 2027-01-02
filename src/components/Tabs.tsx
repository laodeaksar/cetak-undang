import * as stylex from '@stylexjs/stylex';
import { useEffect, useRef, type ReactNode } from 'react';
import { componentStyles } from '@/styles/components';

export interface TabItem<T extends string = string> {
  value: T;
  label: string;
  count?: number;
  disabled?: boolean;
}

export type TabsSize = 'md' | 'xs';

export interface TabsProps<T extends string = string> {
  items: readonly TabItem<T>[];
  value: T;
  onChange: (value: T) => void;
  ariaLabel: string;
  size?: TabsSize;
  /** Elemen aksi tambahan di ujung kanan di dalam kotak tab (mis. "+ Halaman"). */
  trailing?: ReactNode;
}

/** Bilah tab pilihan satu baris yang dapat digulir mulus (adaptasi dari laodeaksar/pos). */
export function Tabs<T extends string = string>({
  items,
  value,
  onChange,
  ariaLabel,
  size = 'md',
  trailing,
}: TabsProps<T>) {
  const listRef = useRef<HTMLDivElement | null>(null);
  const isXs = size === 'xs';

  useEffect(() => {
    const list = listRef.current;
    if (!list) return;
    const activeTab = list.querySelector<HTMLElement>('[role="tab"][aria-selected="true"]');
    if (!activeTab) return;
    const listRect = list.getBoundingClientRect();
    const tabRect = activeTab.getBoundingClientRect();
    const tabLeft = tabRect.left - listRect.left + list.scrollLeft;
    const tabRight = tabLeft + tabRect.width;
    const viewLeft = list.scrollLeft;
    const viewRight = viewLeft + list.clientWidth;
    if (tabLeft < viewLeft) {
      list.scrollTo({ left: tabLeft, behavior: 'smooth' });
    } else if (tabRight > viewRight) {
      list.scrollTo({ left: tabRight - list.clientWidth, behavior: 'smooth' });
    }
  }, [value, items]);

  return (
    <div
      data-tabs-size={size}
      {...stylex.props(componentStyles.tabsWrap, isXs && componentStyles.tabsWrapXs)}
    >
      <div {...stylex.props(componentStyles.tabsList, isXs && componentStyles.tabsListXs)}>
        <div
          ref={listRef}
          role="tablist"
          aria-label={ariaLabel}
          data-tabs-track="true"
          {...stylex.props(componentStyles.tabsTrack, isXs && componentStyles.tabsTrackXs)}
        >
          {items.map((item) => {
            const active = item.value === value;
            return (
              <button
                key={item.value}
                type="button"
                role="tab"
                disabled={item.disabled}
                aria-selected={active}
                onClick={() => onChange(item.value)}
                {...stylex.props(
                  componentStyles.tabItem,
                  isXs && componentStyles.tabItemXs,
                  active && componentStyles.tabItemActive,
                )}
              >
                <span>{item.label}</span>
                {item.count !== undefined ? (
                  <span {...stylex.props(componentStyles.tabCount)}>{item.count}</span>
                ) : null}
              </button>
            );
          })}
        </div>
        {trailing ? (
          <div {...stylex.props(componentStyles.tabsTrailing)}>{trailing}</div>
        ) : null}
      </div>
    </div>
  );
}
