import React from "react";

export const SkeletonBlock = ({ className = "" }) => (
  <div
    className={`animate-pulse rounded-lg bg-slate-800/80 ${className}`}
    aria-hidden="true"
  />
);

export const DashboardSkeleton = () => (
  <main
    className="mx-auto max-w-6xl px-4 py-10 sm:px-6"
    role="status"
    aria-label="Loading dashboard"
  >
    <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
      <div className="space-y-2">
        <SkeletonBlock className="h-8 w-64" />
        <SkeletonBlock className="h-4 w-80 max-w-full" />
      </div>
      <SkeletonBlock className="h-10 w-44" />
    </div>

    <div className="grid gap-4 sm:grid-cols-3">
      {[0, 1, 2].map((i) => (
        <div
          key={i}
          className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6"
        >
          <SkeletonBlock className="h-3 w-28" />
          <SkeletonBlock className="mt-3 h-9 w-20" />
        </div>
      ))}
    </div>

    <div className="mt-6 grid gap-6 lg:grid-cols-2">
      {[0, 1].map((i) => (
        <div
          key={i}
          className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6"
        >
          <SkeletonBlock className="h-5 w-36" />
          <SkeletonBlock className="mt-4 h-64 w-full rounded-xl" />
        </div>
      ))}
    </div>

    <div className="mt-6 rounded-2xl border border-slate-800 bg-slate-900/70 p-6">
      <SkeletonBlock className="h-5 w-40" />
      <div className="mt-4 space-y-3">
        {[0, 1, 2].map((i) => (
          <SkeletonBlock key={i} className="h-10 w-full" />
        ))}
      </div>
    </div>
  </main>
);

export const ResultsSkeleton = () => (
  <main
    className="mx-auto max-w-4xl px-4 py-10 sm:px-6"
    role="status"
    aria-label="Loading results"
  >
    <div className="mb-8 rounded-2xl border border-slate-800 bg-slate-900/70 p-6 sm:p-8">
      <div className="flex flex-col justify-between gap-6 sm:flex-row sm:items-center">
        <div className="space-y-3">
          <SkeletonBlock className="h-5 w-28 rounded-full" />
          <SkeletonBlock className="h-8 w-56" />
          <SkeletonBlock className="h-4 w-48" />
        </div>
        <SkeletonBlock className="h-24 w-36 rounded-2xl" />
      </div>
    </div>

    <div className="space-y-5">
      {[0, 1].map((i) => (
        <div
          key={i}
          className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6"
        >
          <SkeletonBlock className="h-5 w-32" />
          <SkeletonBlock className="mt-4 h-6 w-3/4" />
          <SkeletonBlock className="mt-4 h-24 w-full rounded-xl" />
          <div className="mt-5 grid gap-4 sm:grid-cols-3">
            <SkeletonBlock className="h-6 w-full" />
            <SkeletonBlock className="h-6 w-full" />
            <SkeletonBlock className="h-6 w-full" />
          </div>
        </div>
      ))}
    </div>
  </main>
);

export const SessionSkeleton = () => (
  <main
    className="mx-auto max-w-4xl px-4 py-10 sm:px-6"
    role="status"
    aria-label="Loading interview session"
  >
    <div className="mb-6 flex items-center justify-between gap-4">
      <div className="space-y-2">
        <SkeletonBlock className="h-3 w-28" />
        <SkeletonBlock className="h-5 w-36" />
      </div>
      <SkeletonBlock className="h-9 w-24" />
    </div>
    <SkeletonBlock className="mb-6 h-2 w-full rounded-full" />
    <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6 sm:p-8">
      <SkeletonBlock className="h-5 w-40" />
      <SkeletonBlock className="mt-5 h-7 w-4/5" />
      <SkeletonBlock className="mt-6 h-52 w-full rounded-xl" />
      <div className="mt-6 flex justify-end">
        <SkeletonBlock className="h-10 w-36" />
      </div>
    </div>
  </main>
);

export default { SkeletonBlock, DashboardSkeleton, ResultsSkeleton, SessionSkeleton };
