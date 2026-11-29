import React from 'react';

/** A soft pulsing placeholder. Decorative: screen readers skip it. */
export const Skeleton = ({ className = '' }) => (
  <div aria-hidden="true" className={`animate-pulse rounded-xl bg-slate-200/70 ${className}`} />
);

/** Placeholder for a list or card area while data loads (replaces a centred spinner). */
export const ListSkeleton = ({ rows = 6 }) => (
  <div role="status" aria-live="polite" aria-busy="true" className="space-y-3 py-4">
    <span className="sr-only">Loading</span>
    {Array.from({ length: rows }).map((_, i) => (
      <div key={i} className="flex items-center gap-4 rounded-2xl border border-slate-100 bg-white p-4">
        <Skeleton className="h-10 w-10 shrink-0 rounded-full" />
        <div className="flex-1 space-y-2">
          <Skeleton className="h-3.5 w-2/5" />
          <Skeleton className="h-3 w-3/5" />
        </div>
        <Skeleton className="hidden h-7 w-20 sm:block" />
      </div>
    ))}
  </div>
);

/** Placeholder table rows. Put inside a <tbody> where a "Loading…" row used to be. */
export const TableSkeletonRows = ({ cols = 5, rows = 5 }) => (
  <>
    {Array.from({ length: rows }).map((_, r) => (
      <tr key={r} aria-hidden="true">
        {Array.from({ length: cols }).map((__, c) => (
          <td key={c} className="px-3 py-4"><Skeleton className={`h-3.5 ${c === 0 ? 'w-3/4' : 'w-1/2'}`} /></td>
        ))}
      </tr>
    ))}
  </>
);
