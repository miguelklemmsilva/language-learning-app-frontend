import { useState } from "react";
import { readError } from "../../api/client";
import { PrimaryButton } from "../ui/PrimaryButton";
import { Icon } from "../ui/Icon";
import { answersMatch } from "../../lib/text";
import { HighlightedSentence } from "./HighlightedSentence";
import { SentenceTranslation } from "./SentenceTranslation";
import { playSpeech } from "../../lib/speech";
import { AnswerField } from "./AnswerField";
import { LessonOutcome, PracticeSentence } from "../../types/practice";

type ListeningQuestionProps = {
  sentence: PracticeSentence;
  token: string;
  speechHost: string;
  onGrade: (outcome: LessonOutcome) => void;
};

export function ListeningQuestion({ sentence, token, speechHost, onGrade }: ListeningQuestionProps) {
  const [answer, setAnswer] = useState("");
  const [playing, setPlaying] = useState(false);
  const [audioError, setAudioError] = useState<string | null>(null);
  const [correct, setCorrect] = useState<boolean | null>(null);

  async function listen() {
    setPlaying(true);
    setAudioError(null);
    try {
      await playSpeech(
        sentence.original,
        sentence.country || "",
        token,
        speechHost,
        sentence.voice,
        sentence.voiceContentType
      );
    } catch (error) {
      setAudioError(readError(error));
    } finally {
      setPlaying(false);
    }
  }

  function submit() {
    if (!answer.trim() || correct !== null) return;
    setCorrect(answersMatch(answer, sentence.original));
  }

  return (
    <div className="stack">
      <div className="stack-tight">
        <p className="kicker accent">Listening</p>
        <p className="help">Play the sentence, then type what you hear.</p>
      </div>
      <SpeakerButton playing={playing} onListen={() => void listen()} />
      <AudioError message={audioError} />
      <AnswerField
        value={answer}
        onChange={setAnswer}
        language={sentence.language}
        disabled={correct !== null}
        placeholder="Type what you hear"
        onSubmit={submit}
      />
      <ListeningFeedback correct={correct} sentence={sentence} />
      <ListeningActions correct={correct} answer={answer} onSubmit={submit} onGrade={onGrade} />
    </div>
  );
}

function SpeakerButton({ playing, onListen }: { playing: boolean; onListen: () => void }) {
  if (playing) {
    return (
      <button type="button" className="speaker-button" disabled aria-label="Play sentence">
        <span className="spinner small on-primary" />
      </button>
    );
  }
  return (
    <button type="button" className="speaker-button" onClick={onListen} aria-label="Play sentence">
      <Icon name="volume" size={32} />
    </button>
  );
}

function AudioError({ message }: { message: string | null }) {
  if (!message) return null;
  return <p className="bad-text" style={{ textAlign: "center" }}>{message}</p>;
}

function ListeningFeedback({ correct, sentence }: { correct: boolean | null; sentence: PracticeSentence }) {
  if (correct === null) return null;
  if (correct) return <CorrectListen sentence={sentence} />;
  return <MissedListen sentence={sentence} />;
}

function CorrectListen({ sentence }: { sentence: PracticeSentence }) {
  return (
    <div className="feedback good">
      <h2 className="good-text">Correct</h2>
      <ExpectedSentence sentence={sentence} />
    </div>
  );
}

function MissedListen({ sentence }: { sentence: PracticeSentence }) {
  return (
    <div className="feedback bad">
      <h2 className="bad-text">Not quite</h2>
      <ExpectedSentence sentence={sentence} />
    </div>
  );
}

function ExpectedSentence({ sentence }: { sentence: PracticeSentence }) {
  return (
    <>
      <HighlightedSentence
        text={sentence.original}
        focusStart={sentence.focusStart}
        focusLength={sentence.focusLength}
        style={{ fontSize: 20 }}
      />
      <SentenceTranslation
        original={sentence.original}
        translation={sentence.translation}
        alignment={sentence.alignment}
        focusStart={sentence.focusStart}
        focusLength={sentence.focusLength}
      />
    </>
  );
}

function ListeningActions({
  correct,
  answer,
  onSubmit,
  onGrade,
}: {
  correct: boolean | null;
  answer: string;
  onSubmit: () => void;
  onGrade: (outcome: LessonOutcome) => void;
}) {
  if (correct === null) {
    return <PrimaryButton label="Check" onClick={onSubmit} disabled={!answer.trim()} />;
  }
  if (correct) {
    return (
      <div className="stack-tight">
        <PrimaryButton label="Continue" onClick={() => onGrade("correct")} />
      </div>
    );
  }
  return (
    <div className="stack-tight">
      <PrimaryButton label="Try again later" onClick={() => onGrade("again")} />
      <PrimaryButton label="Skip" tone="quiet" onClick={() => onGrade("skip")} />
    </div>
  );
}
