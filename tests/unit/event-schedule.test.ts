import { describe, expect, it } from "vitest";
import { eventScheduleSchema } from "@/modules/events/schemas";

const empty = { trainingStartsAt: "", trainingEndsAt: "", creativeInputDeadline: "", competitionStartsAt: "", competitionEndsAt: "", submissionDeadline: "", juryStartsAt: "", juryEndsAt: "", resultsAt: "", publicVoteStartsAt: "", publicVoteEndsAt: "" };

describe("etkinlik takvimi", () => {
  it("boş takvim geçerlidir; girilen tarihler UTC'ye çevrilir", () => {
    const parsed = eventScheduleSchema.parse({ ...empty, competitionStartsAt: "2027-03-01T10:00" });
    expect(parsed.competitionStartsAt?.toISOString()).toBe("2027-03-01T07:00:00.000Z");
    expect(parsed.resultsAt).toBeNull();
  });
  it("sırasız kilometre taşlarını reddeder", () => {
    const result = eventScheduleSchema.safeParse({ ...empty, competitionStartsAt: "2027-03-02T10:00", competitionEndsAt: "2027-03-01T10:00", juryEndsAt: "2027-03-05T10:00", resultsAt: "2027-03-04T10:00" });
    expect(result.success).toBe(false);
    expect(result.error?.issues.map((i) => i.path[0]).sort()).toEqual(["competitionEndsAt", "resultsAt"]);
  });
  it("halk oylaması teslimden sonra başlar ve başlangıçtan sonra biter", () => {
    const result = eventScheduleSchema.safeParse({ ...empty, submissionDeadline: "2027-03-03T10:00", publicVoteStartsAt: "2027-03-02T10:00", publicVoteEndsAt: "2027-03-01T10:00" });
    expect(result.error?.issues.map((i) => i.path[0]).sort()).toEqual(["publicVoteEndsAt", "publicVoteStartsAt"]);
  });
});
