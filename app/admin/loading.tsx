export default function AdminLoading() {
  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8" aria-busy="true" aria-label="Loading admin panel">
      <div className="flex flex-wrap justify-between items-center gap-4">
        <div className="space-y-2">
          <div className="venuo-skeleton h-8 w-56 rounded-xl" />
          <div className="venuo-skeleton h-4 w-80 max-w-full rounded-full" />
        </div>
        <div className="venuo-skeleton h-10 w-36 rounded-xl" />
      </div>

      {/* KPI cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {[0, 1, 2].map((i) => (
          <div key={i} className="bg-white rounded-2xl border border-[#E5E5EA] p-5 space-y-3">
            <div className="venuo-skeleton h-3.5 w-32 rounded-full" />
            <div className="venuo-skeleton h-9 w-24 rounded-lg" />
            <div className="venuo-skeleton h-3 w-28 rounded-full" />
          </div>
        ))}
      </div>

      {/* Filter toolbar */}
      <div className="bg-white rounded-2xl border border-[#E5E5EA] p-4 flex flex-wrap justify-between gap-4">
        <div className="venuo-skeleton h-9 w-full max-w-md rounded-xl" />
        <div className="venuo-skeleton h-9 w-40 rounded-xl" />
      </div>

      {/* Grid / Table content shimmer */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <div key={i} className="bg-white rounded-3xl border border-[#E5E5EA] overflow-hidden">
            <div className="venuo-skeleton h-44 w-full rounded-none" />
            <div className="p-5 space-y-3">
              <div className="venuo-skeleton h-5 w-3/4 rounded-lg" />
              <div className="venuo-skeleton h-3.5 w-full rounded-md" />
              <div className="venuo-skeleton h-12 w-full rounded-xl" />
              <div className="flex justify-between pt-2">
                <div className="venuo-skeleton h-8 w-20 rounded-lg" />
                <div className="venuo-skeleton h-8 w-24 rounded-lg" />
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
