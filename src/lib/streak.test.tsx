import { render, screen } from "@testing-library/react";
import { StreakStrip } from "../components/streak/StreakStrip";
import { localPracticeDay, streakDetail, visibleStreak } from "./streak";

const today = "2026-11-14";

test("a lesson yesterday keeps the streak, and a missed day clears it", () => {
  const streak = { current: 4, longest: 9, lastPracticeDay: "2026-11-13" };
  expect(visibleStreak(streak, today)).toBe(4);
  expect(visibleStreak({ ...streak, lastPracticeDay: "2026-11-12" }, today)).toBe(0);
  expect(visibleStreak({ current: 2, longest: 2, lastPracticeDay: today }, today)).toBe(2);
  expect(visibleStreak({ current: 2, longest: 2, lastPracticeDay: "2026-10-31" }, "2026-11-01")).toBe(2);
});

test("local practice day uses the device calendar", () => {
  expect(localPracticeDay(new Date(2026, 10, 14, 23, 30))).toBe("2026-11-14T00:00:00.000Z");
});

test("the strip says whether today still counts", () => {
  const { rerender } = render(
    <StreakStrip streak={{ current: 4, longest: 9, lastPracticeDay: "2026-11-13" }} today={today} />
  );
  const strip = screen.getByRole("status");
  expect(strip).toHaveTextContent("4 day streak");
  expect(strip).toHaveTextContent("Practice today to keep it");
  expect(strip).toHaveClass("live");

  rerender(<StreakStrip streak={{ current: 4, longest: 9, lastPracticeDay: today }} today={today} />);
  expect(screen.getByRole("status")).toHaveTextContent("Done for today");

  rerender(<StreakStrip streak={{ current: 4, longest: 9, lastPracticeDay: "2026-11-12" }} today={today} />);
  expect(screen.getByRole("status")).toHaveTextContent("Start again");
  expect(screen.getByRole("status")).toHaveTextContent("Your best is 9");
  expect(screen.getByRole("status")).not.toHaveClass("live");
});

test("a first day invites the learner back tomorrow", () => {
  expect(streakDetail({ current: 1, longest: 1, lastPracticeDay: today }, today)).toBe("Come back tomorrow.");
});
