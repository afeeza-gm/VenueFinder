export default function AvailabilityLoading() {
  return (
    <div className="bg-white min-h-[75vh] py-10 md:py-16" aria-busy="true" aria-label="Loading availability calendar">
      <div className="venuo-container space-y-8">
        {/* Heading skeleton */}
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-3 max-w-xl">
            <div className="venuo-skeleton h-10 w-64 rounded-xl" />
            <div className="venuo-skeleton h-5 w-80 max-w-full rounded-full" />
          </div>
          <div className="flex items-center gap-3">
            <div className="venuo-skeleton h-11 w-40 rounded-full" />
            <div className="venuo-skeleton h-11 w-56 rounded-full" />
          </div>
        </div>

        {/* Two-column calendar + slot detail skeleton */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-7 bg-white border border-rule rounded-[24px] p-5 md:p-6 space-y-5">
            <div className="flex items-center justify-between">
              <div className="venuo-skeleton h-7 w-40 rounded-lg" />
              <div className="flex gap-2">
                <div className="venuo-skeleton h-9 w-9 rounded-full" />
                <div className="venuo-skeleton h-9 w-9 rounded-full" />
              </div>
            </div>
            <div className="grid grid-cols-7 gap-2">
              {Array.from({ length: 7 }).map((_, i) => (
                <div key={`h-${i}`} className="venuo-skeleton h-4 w-full rounded-md" />
              ))}
              {Array.from({ length: 35 }).map((_, i) => (
                <div key={`d-${i}`} className="venuo-skeleton h-12 md:h-14 w-full rounded-xl" />
              ))}
            </div>
          </div>

          <div className="lg:col-span-5 space-y-4">
            <div className="border border-rule rounded-[24px] p-6 space-y-4">
              <div className="venuo-skeleton h-5 w-32 rounded-full" />
              <div className="venuo-skeleton h-7 w-48 rounded-lg" />
              <div className="space-y-3 pt-2">
                {[0, 1, 2].map((i) => (
                  <div key={i} className="venuo-skeleton h-20 w-full rounded-2xl" />
                ))}
              </div>
              <div className="venuo-skeleton h-11 w-full rounded-full mt-2" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
