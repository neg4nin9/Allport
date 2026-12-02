export default function PatientsSkeleton() {
  return (
    <div
      className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3"
      role="status"
      aria-label="Cargando pacientes"
    >
      {[1, 2, 3, 4, 5, 6].map((i) => (
        <div
          key={i}
          className="animate-pulse space-y-4 rounded-lg border border-[#E6E1D8] bg-[#FDFCFA] p-5"
          aria-hidden="true"
        >
          <div className="flex items-center gap-3">
            <div className="h-11 w-11 rounded-md bg-[#EDE9E0]" />
            <div className="flex-1 space-y-2">
              <div className="h-4 w-3/4 rounded bg-[#EDE9E0]" />
              <div className="h-3 w-1/2 rounded bg-[#F2EEE6]" />
            </div>
          </div>
          <div className="space-y-2 border-t border-[#EDE9E0] pt-3">
            <div className="h-3 w-full rounded bg-[#F2EEE6]" />
            <div className="h-3 w-2/3 rounded bg-[#F2EEE6]" />
          </div>
        </div>
      ))}
    </div>
  );
}
