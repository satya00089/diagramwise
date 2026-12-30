import React from "react";

interface ProblemCardStartButtonProps {
  problemId?: string;
  title: string;
  hasAttempted: boolean;
  onStart: (event: React.MouseEvent<HTMLButtonElement>) => void;
  descriptionId?: string;
  className?: string;
}

const problemCardStartLabel = (
  problemId: string | undefined,
  hasAttempted: boolean,
) =>
  !problemId
    ? "Start unavailable"
    : hasAttempted
      ? "Continue Problem"
      : "Start Problem";

export const ProblemCardStartButton: React.FC<ProblemCardStartButtonProps> = ({
  problemId,
  title,
  hasAttempted,
  onStart,
  descriptionId,
  className = "",
}) => {
  const unavailable = !problemId;
  const label = problemCardStartLabel(problemId, hasAttempted);

  return (
    <button
      type="button"
      onClick={onStart}
      disabled={unavailable}
      aria-label={`${label} for ${title}`}
      aria-describedby={unavailable ? descriptionId : undefined}
      className={`dashboard-primary-cta min-w-0 flex-1 ${unavailable ? "cursor-not-allowed opacity-60" : "cursor-pointer"} px-2 py-3 text-sm font-semibold transition-all duration-300 focus-visible:z-10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand)] ${className}`}
    >
      <span className="whitespace-nowrap">{label}</span>
    </button>
  );
};
