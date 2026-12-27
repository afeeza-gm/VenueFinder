export default function Loading() {
  return (
    <div className="bg-white min-h-[75vh] pt-6 md:pt-8 pb-16" aria-busy="true" aria-label="Loading venues">
      <div className="venuo-container space-y-6">
        {/* Hero headline skeleton */}
        <div className="flex flex-col items-center gap-3 text-center">
          <div className="venuo-skeleton h-12 md:h-16 w-64 md:w-96 rounded-2xl" />
          <div className="venuo-skeleton h-5 w-72 md:w-[520px] rounded-full" />
          <div className="flex items-center gap-3 pt-1">
            <div className="venuo-skeleton h-11 w-36 rounded-full" />
            <div className="venuo-skeleton h-11 w-40 rounded-full" />
          </div>
        </div>

        {/* Hero image frame skeleton */}
        <div className="venuo-skeleton w-full aspect-[4/3] sm:aspect-[16/9] md:aspect-auto md:h-[340px] rounded-[20px]" />

        {/* Stats line skeleton */}
        <div className="flex justify-center">
          <div className="venuo-skeleton h-4 w-64 rounded-full" />
        </div>

        {/* Venue cards grid skeleton */}
        <div className="pt-8 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-10">
          {[0, 1, 2].map((i) => (
            <div key={i} className="space-y-3">
              <div className="venuo-skeleton aspect-[4/3] w-full rounded-[20px]" />
              <div className="flex justify-between gap-4">
                <div className="venuo-skeleton h-3.5 w-32 rounded-full" />
                <div className="venuo-skeleton h-3.5 w-20 rounded-full" />
              </div>
              <div className="venuo-skeleton h-6 w-3/4 rounded-lg" />
              <div className="venuo-skeleton h-4 w-full rounded-md" />
              <div className="venuo-skeleton h-10 w-full rounded-full mt-2" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
