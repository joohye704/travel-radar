import { describe, expect, it, vi } from "vitest";
import { translateTopicText } from "./topics";

describe("topic translation", () => {
  it("translates a title and all core fields in one request", async () => {
    const fetcher = vi.fn(async () => new Response(JSON.stringify([
      [["[[TR0]] 오키나와 호우 경보\n[[TR1]] 오키나와\n[[TR2]] 호우 경보", "", null, null]],
    ]), { status: 200, headers: { "content-type": "application/json" } }));
    const result = await translateTopicText("Heavy rain warning in Okinawa", { region: "Okinawa", warning: "Heavy rain warning" }, fetcher);
    expect(result).toEqual({ title: "오키나와 호우 경보", details: { region: "오키나와", warning: "호우 경보" } });
    expect(fetcher).toHaveBeenCalledTimes(1);
  });

  it("does not call the API for Korean-only topic data", async () => {
    const fetcher = vi.fn();
    const result = await translateTopicText("오키나와 호우 경보", { region: "오키나와" }, fetcher);
    expect(result.title).toBe("오키나와 호우 경보");
    expect(fetcher).not.toHaveBeenCalled();
  });
});
