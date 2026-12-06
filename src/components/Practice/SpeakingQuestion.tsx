import { useEffect, useRef, useState } from "react";
import { readError } from "../../api/client";
import { useAppColors } from "../../hooks/useAppColors";
import { AppColors } from "../../constants/Colors";
import { beginPronunciation, completePronunciation, playRecording, playSpeech, stopPlayback } from "../../lib/speech";
import { PrimaryButton } from "../ui/PrimaryButton";
import { Icon } from "../ui/Icon";
import { HighlightedSentence } from "./HighlightedSentence";
import { SentenceTranslation } from "./SentenceTranslation";
import { LessonOutcome, PracticeSentence, PronunciationResult, PronunciationWord } from "../../types/practice";

type SpeakingQuestionProps = {
  sentence: PracticeSentence;
  token: string;
  speechHost: string;
  onGrade: (outcome: LessonOutcome) => void;
};

type RatingKey = (typeof ratings)[number]["key"];

function wordColor(word: PronunciationWord, colors: AppColors) {
  if (word.errorType === "Omission") return colors.muted;
  if (word.errorType !== "None" || word.accuracy < 60) return colors.danger;
  if (word.accuracy < 80) return colors.warning;
  return colors.success;
}

function scoreColor(value: number, colors: AppColors) {
  if (value >= 80) return colors.success;
  if (value >= 60) return colors.warning;
  return colors.danger;
}

const ratings = [
  {
    key: "pronunciation",
    label: "Pronunciation",
    detail: "Overall score for the pronunciation quality of what you said. It combines accuracy, fluency, and completeness.",
  },
  {
    key: "accuracy",
    label: "Accuracy",
    detail: "How closely the sounds match a native speaker's pronunciation.",
  },
  {
    key: "fluency",
    label: "Fluency",
    detail: "How closely the pauses between words match a native speaker.",
  },
  {
    key: "completeness",
    label: "Completeness",
    detail: "How much of the sentence you pronounced, compared with the full sentence.",
  },
] as const;

function recordingUrlFrom(error: unknown) {
  if (typeof error === "object" && error !== null && "recordingUrl" in error) {
    const url = error.recordingUrl;
    if (typeof url === "string") return url;
  }
  return null;
}

function spokenForm(value: string) {
  return value
    .normalize("NFKC")
    .toLocaleLowerCase()
    .replace(/[.,!?;:¿¡"'“”«»()[\]{}…\-–—]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function matchesSentence(heard: string, target: string) {
  const said = spokenForm(heard);
  const expected = spokenForm(target);
  return expected.length > 0 && said === expected;
}

function scoresFor(result: PronunciationResult | null) {
  if (!result) return null;
  return {
    pronunciation: result.pronScore,
    accuracy: result.accuracy,
    fluency: result.fluency,
    completeness: result.completeness,
  };
}

export function SpeakingQuestion({ sentence, token, speechHost, onGrade }: SpeakingQuestionProps) {
  const { colors } = useAppColors();
  const [playback, setPlayback] = useState<"sentence" | "mine" | null>(null);
  const [preparing, setPreparing] = useState(false);
  const [recording, setRecording] = useState(false);
  const [scoring, setScoring] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<PronunciationResult | null>(null);
  const [recordingUrl, setRecordingUrl] = useState<string | null>(null);
  const [heard, setHeard] = useState("");
  const [openRating, setOpenRating] = useState<RatingKey | null>(null);
  const stopping = useRef(false);
  const mounted = useRef(true);
  const passed = (result?.pronScore ?? 0) >= 60;
  const scoreValues = scoresFor(result);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      stopPlayback();
    };
  }, []);

  useEffect(() => {
    if (!recording) return undefined;
    const timer = window.setTimeout(() => {
      void finishRecording();
    }, 20000);
    return () => window.clearTimeout(timer);
  }, [recording]);

  useEffect(() => {
    if (!recording || !matchesSentence(heard, sentence.original)) return undefined;
    const timer = window.setTimeout(() => {
      void finishRecording();
    }, 500);
    return () => window.clearTimeout(timer);
  }, [recording, heard, sentence.original]);

  async function listen() {
    setPlayback("sentence");
    setError(null);
    try {
      await playSpeech(
        sentence.original,
        sentence.country || "",
        token,
        speechHost,
        sentence.voice,
        sentence.voiceContentType
      );
    } catch (playError) {
      setError(readError(playError));
    } finally {
      setPlayback((current) => {
        if (current === "sentence") return null;
        return current;
      });
    }
  }

  async function replay() {
    if (!recordingUrl) return;
    if (playback === "mine") {
      stopPlayback();
      setPlayback(null);
      return;
    }
    setPlayback("mine");
    setError(null);
    try {
      await playRecording(recordingUrl);
    } catch (playError) {
      setError(readError(playError));
    } finally {
      setPlayback((current) => {
        if (current === "mine") return null;
        return current;
      });
    }
  }

  async function beginRecording() {
    if (preparing || recording || scoring) return;
    setError(null);
    setResult(null);
    setHeard("");
    setOpenRating(null);
    setPreparing(true);
    try {
      stopping.current = false;
      await beginPronunciation(
        sentence.original,
        sentence.country || "",
        token,
        speechHost,
        (text) => {
          if (mounted.current) setHeard(text);
        },
        () => {
          if (mounted.current) void finishRecording();
        }
      );
      if (!mounted.current || stopping.current) return;
      setRecordingUrl(null);
      setRecording(true);
    } catch (recordError) {
      if (mounted.current) setError(readError(recordError));
    } finally {
      if (mounted.current) setPreparing(false);
    }
  }

  async function finishRecording() {
    if (stopping.current) return;
    stopping.current = true;
    setRecording(false);
    setScoring(true);
    setError(null);
    try {
      const assessment = await completePronunciation();
      setRecordingUrl(assessment.recordingUrl);
      setHeard("");
      setResult(assessment.result);
    } catch (scoreError) {
      const url = recordingUrlFrom(scoreError);
      if (url) setRecordingUrl(url);
      setError(readError(scoreError));
    } finally {
      stopping.current = false;
      setScoring(false);
    }
  }

  return (
    <div className="stack">
      <div className="stack-tight">
        <p className="kicker accent">Speaking</p>
        <p className="help">
          Listen, then say the sentence aloud. It finishes when you pause, or when the words match. You can also tap the microphone to stop.
        </p>
      </div>
      <HighlightedSentence text={sentence.original} focusStart={sentence.focusStart} focusLength={sentence.focusLength} />
      <SentenceTranslation
        original={sentence.original}
        translation={sentence.translation}
        alignment={sentence.alignment}
        focusStart={sentence.focusStart}
        focusLength={sentence.focusLength}
      />
      <div className="controls">
        <PlaySentenceButton
          playback={playback}
          preparing={preparing}
          recording={recording}
          scoring={scoring}
          onListen={() => void listen()}
        />
        <MicButton
          preparing={preparing}
          recording={recording}
          scoring={scoring}
          onFinish={() => void finishRecording()}
          onBegin={() => void beginRecording()}
        />
      </div>
      <HeardLine result={result} heard={heard} />
      <SpeakingStatus preparing={preparing} recording={recording} scoring={scoring} />
      <ReplayButton
        url={recordingUrl}
        preparing={preparing}
        recording={recording}
        scoring={scoring}
        playback={playback}
        onReplay={() => void replay()}
      />
      <SpeakingError message={error} />
      <ScorePanel
        result={result}
        scoreValues={scoreValues}
        openRating={openRating}
        colors={colors}
        onToggle={(key) =>
          setOpenRating((current) => {
            if (current === key) return null;
            return key;
          })
        }
      />
      <SpeakingActions result={result} passed={passed} onGrade={onGrade} onRetry={() => setResult(null)} />
    </div>
  );
}

function PlaySentenceButton({
  playback,
  preparing,
  recording,
  scoring,
  onListen,
}: {
  playback: "sentence" | "mine" | null;
  preparing: boolean;
  recording: boolean;
  scoring: boolean;
  onListen: () => void;
}) {
  const busy = preparing || recording || scoring;
  if (playback === "sentence") {
    return (
      <button type="button" className="round-button" disabled aria-label="Play sentence">
        <span className="spinner small" />
      </button>
    );
  }
  return (
    <button type="button" className="round-button" onClick={onListen} disabled={busy} aria-label="Play sentence">
      <Icon name="volume" size={28} />
    </button>
  );
}

function micClass(preparing: boolean, recording: boolean) {
  const names = ["mic-button"];
  if (preparing) names.push("preparing");
  if (recording) names.push("recording");
  return names.join(" ");
}

function micLabel(recording: boolean) {
  if (recording) return "Stop recording";
  return "Start recording";
}

function MicButton({
  preparing,
  recording,
  scoring,
  onFinish,
  onBegin,
}: {
  preparing: boolean;
  recording: boolean;
  scoring: boolean;
  onFinish: () => void;
  onBegin: () => void;
}) {
  function press() {
    if (recording) {
      onFinish();
      return;
    }
    onBegin();
  }
  return (
    <button
      type="button"
      className={micClass(preparing, recording)}
      onClick={press}
      disabled={preparing || scoring}
      aria-label={micLabel(recording)}
    >
      <MicIcon scoring={scoring} recording={recording} />
    </button>
  );
}

function MicIcon({ scoring, recording }: { scoring: boolean; recording: boolean }) {
  if (scoring) return <span className="spinner small on-primary" />;
  if (recording) return <Icon name="stop" size={34} />;
  return <Icon name="mic" size={34} />;
}

function HeardLine({ result, heard }: { result: PronunciationResult | null; heard: string }) {
  if (result || !heard) return null;
  return <p className="heard">{heard}</p>;
}

function SpeakingStatus({ preparing, recording, scoring }: { preparing: boolean; recording: boolean; scoring: boolean }) {
  if (preparing) return <p className="center-note">Getting the microphone ready…</p>;
  if (recording) return <p className="center-note">Listening…</p>;
  if (scoring) return <p className="center-note">Scoring your pronunciation…</p>;
  return <p className="center-note">Tap the microphone and speak</p>;
}

function ReplayButton({
  url,
  preparing,
  recording,
  scoring,
  playback,
  onReplay,
}: {
  url: string | null;
  preparing: boolean;
  recording: boolean;
  scoring: boolean;
  playback: "sentence" | "mine" | null;
  onReplay: () => void;
}) {
  if (!url || preparing || recording || scoring) return null;
  if (playback === "mine") {
    return (
      <button type="button" className="replay" onClick={onReplay}>
        <Icon name="stop" size={18} />
        Playing what you said…
      </button>
    );
  }
  return (
    <button type="button" className="replay" onClick={onReplay}>
      <Icon name="play" size={18} />
      Play what you said
    </button>
  );
}

function SpeakingError({ message }: { message: string | null }) {
  if (!message) return null;
  return <p className="bad-text" style={{ textAlign: "center" }}>{message}</p>;
}

function ScorePanel({
  result,
  scoreValues,
  openRating,
  colors,
  onToggle,
}: {
  result: PronunciationResult | null;
  scoreValues: ReturnType<typeof scoresFor>;
  openRating: RatingKey | null;
  colors: AppColors;
  onToggle: (key: RatingKey) => void;
}) {
  if (!result || !scoreValues) return null;
  return (
    <div className="feedback">
      <p className="sentence" style={{ fontSize: 22 }}>
        {result.words.map((word, index) => (
          <ScoredWord
            key={`${word.text}-${index}`}
            word={word}
            last={index === result.words.length - 1}
            color={wordColor(word, colors)}
          />
        ))}
      </p>
      <div className="stack">
        {ratings.map((rating) => (
          <RatingButton
            key={rating.key}
            label={rating.label}
            detail={rating.detail}
            value={scoreValues[rating.key]}
            open={openRating === rating.key}
            color={scoreColor(scoreValues[rating.key], colors)}
            onPress={() => onToggle(rating.key)}
          />
        ))}
      </div>
    </div>
  );
}

function ScoredWord({ word, last, color }: { word: PronunciationWord; last: boolean; color: string }) {
  if (last) return <span style={{ color }}>{word.text}</span>;
  return <span style={{ color }}>{word.text} </span>;
}

function RatingButton({
  label,
  detail,
  value,
  open,
  color,
  onPress,
}: {
  label: string;
  detail: string;
  value: number;
  open: boolean;
  color: string;
  onPress: () => void;
}) {
  if (open) {
    return (
      <button type="button" className="rating" aria-expanded onClick={onPress}>
        <b style={{ color }}>{value}</b>
        <span className="rating-copy">
          <span className="rating-title">
            {label}
            <Icon name="help" size={18} />
          </span>
          <span className="help">{detail}</span>
        </span>
      </button>
    );
  }
  return (
    <button type="button" className="rating" aria-expanded={false} onClick={onPress}>
      <b style={{ color }}>{value}</b>
      <span className="rating-copy">
        <span className="rating-title">
          {label}
          <Icon name="help" size={18} />
        </span>
      </span>
    </button>
  );
}

function SpeakingActions({
  result,
  passed,
  onGrade,
  onRetry,
}: {
  result: PronunciationResult | null;
  passed: boolean;
  onGrade: (outcome: LessonOutcome) => void;
  onRetry: () => void;
}) {
  if (!result) return null;
  if (passed) {
    return (
      <div className="stack-tight">
        <PrimaryButton label="Continue" onClick={() => onGrade("correct")} />
      </div>
    );
  }
  return (
    <div className="stack-tight">
      <PrimaryButton label="Try again" onClick={onRetry} />
      <PrimaryButton label="Skip" tone="quiet" onClick={() => onGrade("skip")} />
    </div>
  );
}
