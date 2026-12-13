import { describe, expect, it, vi } from "vitest";
import { createReviewSaveQueue, type ReviewSaveStatus } from "./reviewSaveQueue";

describe("sauvegarde du bilan", () => {
  it("ne confirme jamais une version dépassée par une saisie pendant l’envoi", async () => {
    let releaseFirst!: () => void;
    const firstResponse = new Promise<void>((resolve) => { releaseFirst = resolve; });
    let releaseSecond!: () => void;
    const secondResponse = new Promise<void>((resolve) => { releaseSecond = resolve; });
    const persist = vi.fn()
      .mockImplementationOnce(() => firstResponse)
      .mockImplementationOnce(() => secondResponse);
    const statuses: ReviewSaveStatus[] = [];
    const queue = createReviewSaveQueue<string>(persist, (status) => statuses.push(status));

    queue.stage("première version");
    const first = queue.flush();
    await vi.waitFor(() => expect(persist).toHaveBeenCalledTimes(1));
    queue.stage("dernière version");
    const second = queue.flush();
    releaseFirst();
    await first;

    expect(queue.pending).toBe(true);
    expect(statuses).not.toContain("saved");
    releaseSecond();
    await second;
    expect(persist).toHaveBeenNthCalledWith(2, "dernière version");
    expect(queue.pending).toBe(false);
    expect(statuses.at(-1)).toBe("saved");
  });

  it("attend la réponse du serveur avant d’afficher la confirmation", async () => {
    let confirm!: () => void;
    const response = new Promise<void>((resolve) => { confirm = resolve; });
    const statuses: ReviewSaveStatus[] = [];
    const queue = createReviewSaveQueue<string>(() => response, (status) => statuses.push(status));

    queue.stage("bilan");
    const saving = queue.flush();
    expect(statuses.at(-1)).toBe("saving");
    expect(queue.pending).toBe(true);
    confirm();
    await saving;
    expect(statuses.at(-1)).toBe("saved");
  });

  it("rejoue le même enregistrement après une interruption, sans nouvelle ligne logique", async () => {
    const persist = vi.fn()
      .mockRejectedValueOnce(new Error("réseau interrompu"))
      .mockResolvedValueOnce(undefined);
    const statuses: ReviewSaveStatus[] = [];
    const snapshot = { user_id: "compte-test", day: "2026-12-13", note: "dernière saisie" };
    const queue = createReviewSaveQueue<typeof snapshot>(persist, (status) => statuses.push(status));

    queue.stage(snapshot);
    await expect(queue.flush()).rejects.toThrow("réseau interrompu");
    expect(statuses.at(-1)).toBe("error");
    expect(queue.pending).toBe(true);

    await queue.flush();
    expect(persist).toHaveBeenCalledTimes(2);
    expect(persist).toHaveBeenNthCalledWith(1, snapshot);
    expect(persist).toHaveBeenNthCalledWith(2, snapshot);
    expect(statuses.at(-1)).toBe("saved");
    expect(queue.pending).toBe(false);
  });
});
