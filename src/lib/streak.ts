import { Streak } from "../types/api";

export function localPracticeDay(now = new Date()) {
  return new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())).toISOString();
}

function daysSince(lastPracticeDay: string, today: string) {
  const from = new Date(lastPracticeDay).getTime();
  const to = new Date(today).getTime();
  if (Number.isNaN(from) || Number.isNaN(to)) return null;
  return Math.round((to - from) / (24 * 60 * 60 * 1000));
}

export function visibleStreak(streak: Streak, today = localPracticeDay()) {
  if (!streak.lastPracticeDay) return 0;
  const days = daysSince(streak.lastPracticeDay, today);
  return days === 0 || days === 1 ? streak.current : 0;
}

export function practicedToday(streak: Streak, today = localPracticeDay()) {
  if (!streak.lastPracticeDay) return false;
  return daysSince(streak.lastPracticeDay, today) === 0;
}

export function streakFromUser(user: {
  currentStreak?: number;
  longestStreak?: number;
  lastPracticeDay?: string | null;
} | null | undefined): Streak {
  return {
    current: user?.currentStreak ?? 0,
    longest: user?.longestStreak ?? 0,
    lastPracticeDay: user?.lastPracticeDay,
  };
}

export function streakTitle(streak: Streak, today = localPracticeDay()) {
  const count = visibleStreak(streak, today);
  if (count === 0) return streak.longest > 0 ? "Start again" : "No streak yet";
  if (count === 1) return "1 day streak";
  return `${count} day streak`;
}

export function streakDetail(streak: Streak, today = localPracticeDay()) {
  const count = visibleStreak(streak, today);
  const best = streak.longest > count ? ` Best is ${streak.longest}.` : "";
  if (count === 0) {
    return streak.longest > 0 ? `Your best is ${streak.longest}.` : "Finish a lesson to start one.";
  }
  if (practicedToday(streak, today)) {
    return count === 1 ? `Come back tomorrow.${best}` : `Done for today.${best}`;
  }
  return `Practice today to keep it.${best}`;
}
