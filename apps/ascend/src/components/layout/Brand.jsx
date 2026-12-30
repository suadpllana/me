import { Link } from "react-router-dom";
import SantaHat from "../xmas/SantaHat";

// The cartoon "A!" badge (in a Santa hat) + Ascend! wordmark.
export default function Brand({ compact = false }) {
  return (
    <Link to="/daily" className="flex items-center gap-2.5 shrink-0 group" aria-label="Ascend! — Daily">
      <span className="relative grid place-items-center w-10 h-10 rounded-[14px] border-[3px] border-edge bg-[#ffbe0b] shadow-[3px_3px_0_#07051a] shrink-0 -rotate-6 group-hover:rotate-6 transition-transform duration-300">
        <span className="font-brand text-[19px] leading-none text-onfill translate-y-[2px]" aria-hidden="true">
          A!
        </span>
        <SantaHat className="absolute -top-[17px] -left-[9px] w-[34px] -rotate-[14deg]" />
      </span>
      {!compact && (
        <span className="font-brand uppercase tracking-[0.04em] text-[22px] text-ink leading-none whitespace-nowrap translate-y-[2px] [text-shadow:2px_2px_0_#ffbe0b] group-hover:[text-shadow:2px_2px_0_#9b5cff] transition-[text-shadow]">
          Ascend!
        </span>
      )}
    </Link>
  );
}
