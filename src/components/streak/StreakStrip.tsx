import { Icon } from "../ui/Icon";
import { streakDetail, streakTitle, visibleStreak } from "../../lib/streak";
import { Streak } from "../../types/api";

export function StreakStrip({ streak, today }: { streak: Streak; today?: string }) {
  const title = streakTitle(streak, today);
  const detail = streakDetail(streak, today);
  if (visibleStreak(streak, today) > 0) return <LiveStreak title={title} detail={detail} />;
  return <QuietStreak title={title} detail={detail} />;
}

function LiveStreak({ title, detail }: { title: string; detail: string }) {
  return (
    <section className="streak-strip live" role="status" aria-label={`${title}. ${detail}`}>
      <Icon name="flame" size={22} />
      <StreakCopy title={title} detail={detail} />
    </section>
  );
}

function QuietStreak({ title, detail }: { title: string; detail: string }) {
  return (
    <section className="streak-strip" role="status" aria-label={`${title}. ${detail}`}>
      <Icon name="flame" size={22} />
      <StreakCopy title={title} detail={detail} />
    </section>
  );
}

function StreakCopy({ title, detail }: { title: string; detail: string }) {
  return (
    <div className="streak-copy">
      <strong>{title}</strong>
      <p>{detail}</p>
    </div>
  );
}
