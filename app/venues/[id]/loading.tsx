export default function VenueDetailLoading() {
  return (
    <div className="bg-white min-h-[75vh]" aria-busy="true" aria-label="Loading venue details">
      <div className="venuo-container py-8 md:py-12 space-y-10">
        <div className="venuo-skeleton h-5 w-24 rounded-full" />

        <div className="space-y-3 max-w-3xl">
          <div className="venuo-skeleton h-4 w-44 rounded-full" />
          <div className="venuo-skeleton h-12 w-4/5 rounded-2xl" />
          <div className="venuo-skeleton h-4 w-64 rounded-full" />
        </div>

        <div className="venuo-skeleton aspect-[16/9] max-h-[580px] w-full rounded-[20px]" />

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
          <div className="lg:col-span-7 space-y-6">
            <div className="venuo-skeleton h-7 w-40 rounded-lg" />
            <div className="space-y-2.5">
              <div className="venuo-skeleton h-4 w-full rounded-md" />
              <div className="venuo-skeleton h-4 w-5/6 rounded-md" />
              <div className="venuo-skeleton h-4 w-2/3 rounded-md" />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4">
              {[0, 1, 2, 3].map((i) => (
                <div key={i} className="venuo-skeleton h-16 w-full rounded-2xl" />
              ))}
            </div>
          </div>

          <div className="lg:col-span-5 border border-rule rounded-[24px] p-6 space-y-4">
            <div className="venuo-skeleton h-7 w-36 rounded-lg" />
            {[0, 1, 2].map((i) => (
              <div key={i} className="venuo-skeleton h-14 w-full rounded-xl" />
            ))}
            <div className="venuo-skeleton h-12 w-full rounded-full mt-2" />
          </div>
        </div>
      </div>
    </div>
  );
}
