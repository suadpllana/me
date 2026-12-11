import { Link } from "react-router-dom";

// The cartoon "A!" badge + Ascend! wordmark.
export default function Brand({ compact = false }) {
  return (
    <Link to="/" className="flex items-center gap-2.5 shrink-0 group" aria-label="Ascend! — home">
      <span className="relative grid place-items-center w-10 h-10 rounded-[14px] border-[3px] border-edge bg-[#ffbe0b] shadow-[3px_3px_0_#07051a] shrink-0 -rotate-6 group-hover:rotate-6 transition-transform duration-300">
        <span className="font-brand text-[19px] leading-none text-onfill translate-y-[2px]" aria-hidden="true">
          A!
        </span>
      </span>
      {!compact && (
        <span className="font-brand uppercase tracking-[0.04em] text-[22px] text-ink leading-none whitespace-nowrap translate-y-[2px] [text-shadow:2px_2px_0_#ffbe0b] group-hover:[text-shadow:2px_2px_0_#9b5cff] transition-[text-shadow]">
          Ascend!
        </span>
      )}
    </Link>
  );
}
