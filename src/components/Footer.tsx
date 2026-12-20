import { KosmcLogo } from "./KosmcLogo";

export function Footer() {
  return (
    <footer className="relative mt-24 overflow-hidden bg-[#0B0D10]">
      {/* Subtle faded hairline top divider */}
      <div
        aria-hidden="true"
        className="mx-auto h-px max-w-7xl bg-gradient-to-r from-transparent via-white/[0.14] to-transparent"
      />

      {/* Soft ambient floor glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-16 left-1/2 h-32 w-[520px] -translate-x-1/2 rounded-full bg-blue-500/[0.07] blur-3xl"
      />

      <div className="relative mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-4 py-10 sm:flex-row sm:px-6 lg:px-8">
        <div className="flex flex-col items-center gap-1.5 sm:items-start">
          <KosmcLogo />
          <p className="text-xs text-slate-500">
            Independent cinema, uninterrupted.
          </p>
        </div>

        <p className="text-xs text-slate-500">
          © {new Date().getFullYear()} KOSMC Stream
        </p>
      </div>
    </footer>
  );
}
