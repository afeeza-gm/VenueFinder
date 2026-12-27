export default function BookLoading() {
  return (
    <div className="bg-white min-h-[75vh] py-10 md:py-16" aria-busy="true" aria-label="Loading booking form">
      <div className="venuo-container space-y-8">
        <div className="flex flex-col items-center gap-3 text-center">
          <div className="venuo-skeleton h-10 w-52 rounded-xl" />
          <div className="venuo-skeleton h-5 w-80 max-w-full rounded-full" />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-7 border border-rule rounded-[24px] p-6 md:p-8 space-y-6">
            <div className="flex gap-3">
              {[0, 1, 2].map((i) => (
                <div key={i} className="venuo-skeleton h-8 flex-1 rounded-full" />
              ))}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {[0, 1, 2, 3].map((i) => (
                <div key={i} className="space-y-2">
                  <div className="venuo-skeleton h-4 w-24 rounded-md" />
                  <div className="venuo-skeleton h-11 w-full rounded-xl" />
                </div>
              ))}
            </div>
            <div className="space-y-3 pt-2">
              {[0, 1, 2].map((i) => (
                <div key={i} className="venuo-skeleton h-16 w-full rounded-2xl" />
              ))}
            </div>
            <div className="venuo-skeleton h-12 w-48 rounded-full" />
          </div>

          <div className="lg:col-span-5 border border-rule rounded-[24px] p-6 space-y-4">
            <div className="flex items-center gap-3.5 pb-4 border-b border-rule">
              <div className="venuo-skeleton w-20 h-16 rounded-xl shrink-0" />
              <div className="space-y-2 flex-1">
                <div className="venuo-skeleton h-3 w-20 rounded-full" />
                <div className="venuo-skeleton h-4 w-44 rounded-md" />
                <div className="venuo-skeleton h-3 w-32 rounded-md" />
              </div>
            </div>
            {[0, 1, 2, 3, 4].map((i) => (
              <div key={i} className="flex justify-between gap-4">
                <div className="venuo-skeleton h-4 w-32 rounded-md" />
                <div className="venuo-skeleton h-4 w-20 rounded-md" />
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
