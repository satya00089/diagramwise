import React from "react";
import { MdArrowForward, MdPlayArrow } from "react-icons/md";

export type ProblemDetailState = "checking" | "available" | "unavailable";

interface ProblemStartActionProps {
  problemId?: string;
  detailState: ProblemDetailState;
  onStart: () => void;
}

export const ProblemStartAction: React.FC<ProblemStartActionProps> = ({
  problemId,
  detailState,
  onStart,
}) => {
  const canStart = Boolean(problemId);

  return (
    <>
      <button
        type="button"
        onClick={onStart}
        className="problem-primary-cta mt-6 inline-flex w-full items-center justify-center gap-2 rounded-xl px-5 py-3 font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand)]"
      >
        {canStart && <MdPlayArrow className="text-xl" aria-hidden="true" />}
        {canStart ? "Start designing" : "Browse available challenges"}
      </button>
      <p className="mt-3 text-center text-xs leading-5 text-muted">
        {canStart
          ? "Sign in to open the editor and save your design."
          : detailState === "checking"
            ? "This guide is ready to read while we check for a live challenge."
            : "This guide is still available, but a live challenge ID could not be loaded. Browse the catalog to start another available challenge."}
      </p>
    </>
  );
};

const problemSecondaryActionLabel = (problemId?: string) =>
  problemId ? "Start this challenge" : "Browse available challenges";

export const ProblemStartSecondaryAction: React.FC<ProblemStartActionProps> = ({
  problemId,
  onStart,
}) => (
  <button
    type="button"
    onClick={onStart}
    className="problem-secondary-cta mt-6 inline-flex items-center gap-2 px-5 py-3 font-semibold transition hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2"
  >
    {problemSecondaryActionLabel(problemId)} <MdArrowForward aria-hidden="true" />
  </button>
);
