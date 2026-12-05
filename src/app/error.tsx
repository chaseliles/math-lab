"use client";

export default function AppError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="mx-auto max-w-lg px-4 py-16 text-center text-[#f3f5fb]">
      <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#fb7185]">
        Page error
      </p>
      <h1 className="mt-2 text-2xl font-medium tracking-tight">
        This screen could not load
      </h1>
      <p className="mt-2 text-sm text-[#c8c9ce]">
        {error.message || "A client-side exception occurred."}
      </p>
      <button
        type="button"
        onClick={() => reset()}
        className="lab-pill lab-pill-solid mt-5"
      >
        Try again
      </button>
    </div>
  );
}
