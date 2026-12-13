export type ReviewSaveStatus = "idle" | "pending" | "saving" | "saved" | "error";

export type ReviewSaveQueue<T> = {
  readonly pending: boolean;
  stage: (snapshot: T) => void;
  flush: () => Promise<void>;
};

/**
 * Sérialise les écritures et ne confirme que la dernière version réellement acceptée.
 * L'écriture doit être idempotente : une nouvelle tentative rejoue le même enregistrement logique.
 */
export function createReviewSaveQueue<T>(
  persist: (snapshot: T) => Promise<void>,
  onStatus: (status: ReviewSaveStatus) => void,
): ReviewSaveQueue<T> {
  let latest: T | undefined;
  let revision = 0;
  let confirmedRevision = 0;
  let latestCall = 0;
  let tail: Promise<void> = Promise.resolve();

  return {
    get pending() {
      return revision !== confirmedRevision;
    },
    stage(snapshot: T) {
      latest = snapshot;
      revision += 1;
      onStatus("pending");
    },
    flush() {
      if (latest === undefined) return Promise.resolve();
      const call = ++latestCall;
      onStatus("saving");
      const job = tail.catch(() => undefined).then(async () => {
        const targetRevision = revision;
        const snapshot = latest as T;
        try {
          await persist(snapshot);
        } catch (error) {
          if (call === latestCall) onStatus("error");
          throw error;
        }
        confirmedRevision = Math.max(confirmedRevision, targetRevision);
        if (call === latestCall) {
          onStatus(targetRevision === revision ? "saved" : "pending");
        }
      });
      tail = job;
      return job;
    },
  };
}
