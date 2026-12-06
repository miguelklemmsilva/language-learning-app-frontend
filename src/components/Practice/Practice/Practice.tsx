import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useUserData } from "../../../api/userService";
import { LoadingScreen } from "../../../routes/LoadingScreen";
import { PrimaryButton } from "../../ui/PrimaryButton";
import { Icon } from "../../ui/Icon";
import { LessonComplete } from "../LessonComplete";
import { ListeningQuestion } from "../ListeningQuestion";
import { SpeakingQuestion } from "../SpeakingQuestion";
import { TranslationQuestion } from "../TranslationQuestion";
import { useLesson } from "../../../hooks/useLesson";
import { isRecording, stopPlayback, stopRecording } from "../../../lib/speech";

type Lesson = ReturnType<typeof useLesson>;

export default function Practice() {
  const navigate = useNavigate();
  const { data, isLoading } = useUserData();
  const active = data?.userLanguages?.find((item) => item.language === data.user.activeLanguage);
  const lesson = useLesson(active);

  useEffect(() => {
    return () => {
      stopPlayback();
      if (isRecording()) void stopRecording();
    };
  }, []);

  function leave() {
    if (lesson.status === "ready") {
      const confirmed = window.confirm(
        "Leave lesson? Finished words are saved. Unfinished words start over."
      );
      if (!confirmed) return;
    }
    navigate("/home");
  }

  if (isLoading || (!active && lesson.status === "loading")) {
    return <LoadingScreen label="Preparing your lesson…" />;
  }

  return (
    <div className="practice-screen">
      <PracticeHeader lesson={lesson} onLeave={leave} />
      <div className="practice-body">
        <PracticeStage lesson={lesson} onHome={() => navigate("/home")} onWords={() => navigate("/vocabulary", { replace: true })} />
      </div>
    </div>
  );
}

function progressRatio(solved: number, total: number) {
  if (total === 0) return 0;
  return solved / total;
}

function PracticeHeader({ lesson, onLeave }: { lesson: Lesson; onLeave: () => void }) {
  const progress = progressRatio(lesson.solved, lesson.sentences.length);

  return (
    <div className="practice-header">
      <button type="button" className="icon-button" onClick={onLeave} aria-label="Close lesson">
        <Icon name="close" size={26} />
      </button>
      <div className="progress-track" aria-hidden="true">
        <div className="progress-fill" style={{ width: `${Math.round(progress * 100)}%` }} />
      </div>
      <ProgressCount solved={lesson.solved} total={lesson.sentences.length} />
    </div>
  );
}

function ProgressCount({ solved, total }: { solved: number; total: number }) {
  if (total === 0) return <div className="practice-count" />;
  return (
    <div className="practice-count">
      {solved}/{total}
    </div>
  );
}

function PracticeStage({
  lesson,
  onHome,
  onWords,
}: {
  lesson: Lesson;
  onHome: () => void;
  onWords: () => void;
}) {
  const current = lesson.current;
  if (lesson.status === "loading") return <WritingSentences />;
  if (lesson.status === "empty") return <EmptyLesson onWords={onWords} />;
  if (lesson.status === "error") return <LessonStartError message={lesson.errorMessage} onHome={onHome} />;
  if (lesson.status === "ready" && current && current.type === "translation") {
    return (
      <TranslationQuestion
        key={`${lesson.index}-${lesson.attempt}`}
        sentence={current}
        onGrade={lesson.grade}
        onWordAdded={lesson.noteAddedWord}
        onWordRevision={lesson.noteRevisionWord}
        canComeBackLater={canReturnToTranslation(lesson)}
      />
    );
  }
  if (lesson.status === "ready" && current && current.type === "listening") {
    return (
      <ListeningQuestion
        key={`${lesson.index}-${lesson.attempt}`}
        sentence={current}
        token={lesson.token}
        speechHost={lesson.speechHost}
        onGrade={lesson.grade}
      />
    );
  }
  if (lesson.status === "ready" && current && current.type === "speaking") {
    return (
      <SpeakingQuestion
        key={`${lesson.index}-${lesson.attempt}`}
        sentence={current}
        token={lesson.token}
        speechHost={lesson.speechHost}
        onGrade={lesson.grade}
      />
    );
  }
  if (lesson.status === "done") return <FinishedLesson lesson={lesson} onHome={onHome} />;
  return null;
}

function canReturnToTranslation(lesson: Lesson) {
  return lesson.sentences.some(
    (item, itemIndex) => itemIndex !== lesson.index && !item.correct && item.type === "translation"
  );
}

function WritingSentences() {
  return (
    <div className="page-message">
      <span className="spinner" />
      <p className="muted">Writing sentences…</p>
    </div>
  );
}

function EmptyLesson({ onWords }: { onWords: () => void }) {
  return (
    <div className="page-message">
      <h1 className="title">Nothing is due</h1>
      <p className="muted">Add words, or come back when the ones you already know are ready to review.</p>
      <PrimaryButton label="Go to words" onClick={onWords} />
    </div>
  );
}

function LessonStartError({ message, onHome }: { message: string | null; onHome: () => void }) {
  return (
    <div className="page-message">
      <h1 className="title">Could not start the lesson</h1>
      <p className="muted">{message}</p>
      <PrimaryButton label="Back home" onClick={onHome} />
    </div>
  );
}

function FinishedLesson({ lesson, onHome }: { lesson: Lesson; onHome: () => void }) {
  return (
    <LessonComplete
      sentences={lesson.sentences}
      addedWords={lesson.addedWords}
      revisionWords={lesson.revisionWords}
      saving={lesson.saving}
      streak={lesson.streak}
      error={lesson.finishError}
      onRetry={lesson.retrySave}
      onDone={onHome}
    />
  );
}
