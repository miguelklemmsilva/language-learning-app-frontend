import { useNavigate } from "react-router-dom";
import { useUserData } from "../../../api/userService";
import { useVocabulary } from "../../../api/vocabularyService";
import { LoadingScreen } from "../../../routes/LoadingScreen";
import { PrimaryButton } from "../../ui/PrimaryButton";
import { Icon, IconName } from "../../ui/Icon";
import { WordRow } from "../../words/WordRow";
import { countryInfo, languageInfo } from "../../../constants/languages";
import { formatMinutes } from "../../../lib/text";
import { streakFromUser } from "../../../lib/streak";
import { dueWords, nextDueMinutes } from "../../../lib/words";
import { StreakStrip } from "../../streak/StreakStrip";
import { Word } from "../../../types/api";

const EXERCISES: { key: "translation" | "listening" | "speaking"; label: string; icon: IconName }[] = [
  { key: "translation", label: "Translate", icon: "language" },
  { key: "listening", label: "Listen", icon: "headset" },
  { key: "speaking", label: "Speak", icon: "mic" },
];

export default function Home() {
  const navigate = useNavigate();
  const { data, isLoading, isError, refetch } = useUserData();
  const activeLanguage = data?.user.activeLanguage;
  const active = data?.userLanguages?.find((item) => item.language === activeLanguage);
  const vocabulary = useVocabulary(activeLanguage);
  const info = languageInfo(activeLanguage);
  const country = countryInfo(activeLanguage, active?.country);
  const words = vocabulary.data ?? [];
  const due = dueWords(words);
  const exercisesOn = Boolean(active?.translation || active?.listening || active?.speaking);
  const upcoming = nextDueMinutes(words);

  if (isLoading || vocabulary.isLoading || !activeLanguage) return <LoadingScreen />;

  if (isError || vocabulary.isError || !data || !active || !info) {
    return (
      <div className="page">
        <div className="page-message">
          <h1 className="title">Could not load your studies</h1>
          <PrimaryButton
            label="Try again"
            onClick={() => {
              void refetch();
              void vocabulary.refetch();
            }}
          />
        </div>
      </div>
    );
  }

  const action = nextAction(due, words, exercisesOn, upcoming);

  return (
    <div className="page">
      <div className="spread">
        <div>
          <p className="kicker">Studying</p>
          <h1 className="title">{info.label}</h1>
          <p className="muted">
            {country?.flag} {active.country}
          </p>
        </div>
        <span className="flag-xl">{info.flag}</span>
      </div>
      <StreakStrip streak={streakFromUser(data.user)} />
      <section className="hero">
        <p className="hero-count">{due.length}</p>
        <p className="muted" style={{ marginTop: -8 }}>
          {action.detail}
        </p>
        <div className="wrap">
          {EXERCISES.map((exercise) => (
            <ExerciseChip key={exercise.key} label={exercise.label} icon={exercise.icon} enabled={Boolean(active[exercise.key])} />
          ))}
        </div>
        <PrimaryButton label={action.label} onClick={() => navigate(action.path)} />
      </section>
      <div className="spread">
        <h2 className="section-title">Due now</h2>
        <button type="button" className="text-button" onClick={() => navigate("/vocabulary")}>
          All words
        </button>
      </div>
      <DueNow due={due} totalWords={words.length} />
    </div>
  );
}

function nextAction(due: Word[], words: Word[], exercisesOn: boolean, upcoming: number | null) {
  if (!exercisesOn) {
    return {
      label: "Choose exercises",
      path: "/settings",
      detail: "Turn on translation, listening, or speaking.",
    };
  }
  if (due.length === 0 && words.length === 0) {
    return {
      label: "Add words",
      path: "/vocabulary",
      detail: "Start with a few words you want to learn.",
    };
  }
  if (due.length === 0) {
    if (upcoming === null) {
      return { label: "Review words", path: "/vocabulary", detail: "You are caught up." };
    }
    return {
      label: "Review words",
      path: "/vocabulary",
      detail: `Next review ${formatMinutes(upcoming).toLowerCase()}.`,
    };
  }
  if (due.length === 1) {
    return { label: "Practice", path: "/practice", detail: "1 word is ready." };
  }
  return { label: "Practice", path: "/practice", detail: `${due.length} words are ready.` };
}

function ExerciseChip({ label, icon, enabled }: { label: string; icon: IconName; enabled: boolean }) {
  if (enabled) {
    return (
      <span className="exercise-chip on">
        <Icon name={icon} size={16} />
        {label}
      </span>
    );
  }
  return (
    <span className="exercise-chip">
      <Icon name={icon} size={16} />
      {label}
    </span>
  );
}

function DueNow({ due, totalWords }: { due: Word[]; totalWords: number }) {
  if (due.length === 0) return <DueEmpty totalWords={totalWords} />;
  return (
    <div className="stack-tight">
      {due.slice(0, 8).map((word) => (
        <WordRow key={word.word} word={word} />
      ))}
    </div>
  );
}

function DueEmpty({ totalWords }: { totalWords: number }) {
  if (totalWords === 0) return <p className="muted">Your word list is empty.</p>;
  return <p className="muted">Nothing is due. Enjoy the break.</p>;
}
