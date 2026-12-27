export default function StatusLoading() {
  return (
    <div className="bg-white min-h-[70vh] py-10 md:py-16" aria-busy="true" aria-label="Loading status tracker">
      <div className="venuo-container max-w-4xl space-y-10">
        <div className="flex flex-col items-center gap-3 text-center">
          <div className="venuo-skeleton h-10 w-52 rounded-xl" />
          <div className="venuo-skeleton h-5 w-80 max-w-full rounded-full" />
        </div>

        <div className="border border-rule rounded-[24px] p-6 md:p-8 space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <div className="venuo-skeleton h-4 w-32 rounded-md" />
              <div className="venuo-skeleton h-12 w-full rounded-xl" />
            </div>
            <div className="space-y-2">
              <div className="venuo-skeleton h-4 w-28 rounded-md" />
              <div className="venuo-skeleton h-12 w-full rounded-xl" />
            </div>
          </div>
          <div className="venuo-skeleton h-11 w-44 rounded-full" />
        </div>
      </div>
    </div>
  );
}
