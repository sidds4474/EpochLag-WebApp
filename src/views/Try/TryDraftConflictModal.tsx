"use client";

// Shown by TryCapture when useTryDraftGuard surfaces an in-progress onboarding
// draft on /try entry. Two choices: keep the onboarding draft (routes back
// to where they left off) or start fresh (wipes + mints a new anon draft).

export default function TryDraftConflictModal({
  onContinueOnboarding,
  onStartFresh,
}: {
  onContinueOnboarding: () => void;
  onStartFresh: () => void;
}) {
  return (
    <div className="try-modal-backdrop" role="dialog" aria-modal="true">
      <div className="try-modal">
        <h2 className="try-modal__title">You have an unfinished story</h2>
        <p className="try-modal__body">
          Looks like you started composing a story earlier. Would you like to
          continue where you left off, or start fresh?
        </p>
        <div className="try-modal__actions">
          <button
            type="button"
            className="try-cta try-cta--ghost"
            onClick={onStartFresh}
          >
            Start fresh
          </button>
          <button
            type="button"
            className="try-cta"
            onClick={onContinueOnboarding}
          >
            Continue where I left off
          </button>
        </div>
      </div>
    </div>
  );
}
