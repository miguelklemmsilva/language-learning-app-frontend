import { PrimaryButton } from "../ui/PrimaryButton";
import { Icon, IconName } from "../ui/Icon";
import { HighlightedSentence } from "./HighlightedSentence";
import { SentenceTranslation } from "./SentenceTranslation";
import { PracticeSentence } from "../../types/practice";
import { Streak } from "../../types/api";
import { StreakStrip } from "../streak/StreakStrip";

const ICONS: Record<PracticeSentence["type"], IconName> = {
  translation: "language",
  listening: "headset",
  speaking: "mic",
};

type LessonCompleteProps = {
  sentences: PracticeSentence[];
  addedWords: string[];
  revisionWords: string[];
  saving: boolean;
  streak: Streak | null;
  error: string | null;
  onRetry: () => void;
  onDone: () => void;
};

export function LessonComplete({
  sentences,
  addedWords,
  revisionWords,
  saving,
  streak,
  error,
  onRetry,
  onDone,
}: LessonCompleteProps) {
  const noMistakes = sentences.filter((sentence) => sentence.mistakes === 0).length;

  return (
    <div className="stack">
      <div className="stack-tight">
        <h1 className="title">Lesson complete</h1>
        <p className="muted">
          {noMistakes} of {sentences.length} with no mistakes.
        </p>
      </div>
      <CompletedStreak streak={streak} />
      <WordGroup title="Added" words={addedWords} />
      <WordGroup title="Needs revision" words={revisionWords} />
      <SaveFailure error={error} saving={saving} onRetry={onRetry} />
      {sentences.map((sentence, index) => (
        <SentenceSummary key={`${sentence.type}-${sentence.word}-${index}`} sentence={sentence} />
      ))}
      <DoneButton saving={saving} failed={Boolean(error)} onDone={onDone} />
    </div>
  );
}

function CompletedStreak({ streak }: { streak: Streak | null }) {
  if (!streak) return null;
  return <StreakStrip streak={streak} />;
}

function SaveFailure({ error, saving, onRetry }: { error: string | null; saving: boolean; onRetry: () => void }) {
  if (!error) return null;
  return (
    <div className="feedback bad">
      <p className="bad-text">{error}</p>
      <PrimaryButton label="Save progress" onClick={onRetry} loading={saving} />
    </div>
  );
}

function SentenceSummary({ sentence }: { sentence: PracticeSentence }) {
  return (
    <article className="summary-card">
      <div className="spread">
        <span className="status-row">
          <Icon name={ICONS[sentence.type]} size={18} />
          <strong>{sentence.word}</strong>
        </span>
        <MistakeCount mistakes={sentence.mistakes} />
      </div>
      <HighlightedSentence
        text={sentence.original}
        focusStart={sentence.focusStart}
        focusLength={sentence.focusLength}
        className=""
        style={{ margin: 0, fontWeight: 600, fontSize: 16 }}
      />
      <SentenceTranslation
        original={sentence.original}
        translation={sentence.translation}
        alignment={sentence.alignment}
        focusStart={sentence.focusStart}
        focusLength={sentence.focusLength}
      />
    </article>
  );
}

function MistakeCount({ mistakes }: { mistakes: number }) {
  if (mistakes === 0) return <span className="good-text">No mistakes</span>;
  if (mistakes === 1) return <span className="warn-text">1 miss</span>;
  return <span className="warn-text">{mistakes} misses</span>;
}

function DoneButton({ saving, failed, onDone }: { saving: boolean; failed: boolean; onDone: () => void }) {
  if (saving) return <PrimaryButton label="Saving…" onClick={onDone} disabled={!failed} />;
  return <PrimaryButton label="Back home" onClick={onDone} />;
}

function WordGroup({ title, words }: { title: string; words: string[] }) {
  if (words.length === 0) return null;
  return (
    <div className="stack-tight">
      <h2 className="section-title" style={{ fontSize: 18 }}>
        {title}
      </h2>
      <div className="wrap">
        {words.map((word) => (
          <span key={word} className="chip">
            {word}
          </span>
        ))}
      </div>
    </div>
  );
}
