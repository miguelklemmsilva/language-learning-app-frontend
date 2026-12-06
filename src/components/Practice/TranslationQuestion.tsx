import { ReactNode, useState } from "react";
import { readError } from "../../api/client";
import { verifySentence } from "../../api/practiceService";
import { PrimaryButton } from "../ui/PrimaryButton";
import { AlignedPrompt } from "./AlignedPrompt";
import { HighlightedSentence } from "./HighlightedSentence";
import { AnswerField } from "./AnswerField";
import { VerifySentenceResponse } from "../../types/api";
import { LessonOutcome, PracticeSentence } from "../../types/practice";

type TranslationVerdict = "correct" | "incorrect" | "technicallyCorrect";
type VerdictTone = "bad" | "warn" | "good";

type TranslationQuestionProps = {
  sentence: PracticeSentence;
  onGrade: (outcome: LessonOutcome) => void;
  onWordAdded?: (word: string) => void;
  onWordRevision?: (word: string) => void;
  canComeBackLater?: boolean;
};

export function TranslationQuestion({
  sentence,
  onGrade,
  onWordAdded,
  onWordRevision,
  canComeBackLater = false,
}: TranslationQuestionProps) {
  const [answer, setAnswer] = useState("");
  const [checking, setChecking] = useState(false);
  const [result, setResult] = useState<VerifySentenceResponse | null>(null);
  const [gaveUp, setGaveUp] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const prompt = sentence.translation?.trim();
  const verdict = verdictOf(result);

  async function submit() {
    if (!answer.trim() || checking) return;
    setChecking(true);
    setError(null);
    try {
      setResult(await verifySentence(sentence, answer));
    } catch (submitError) {
      setError(readError(submitError));
    } finally {
      setChecking(false);
    }
  }

  function giveUp() {
    if (checking || result) return;
    setGaveUp(true);
    setResult({ verdict: "incorrect", isCorrect: false, explanation: null });
  }

  return (
    <div className="stack">
      <div className="stack-tight">
        <p className="kicker accent">Translation</p>
        <p className="help">Translate into {sentence.language}.</p>
      </div>
      <TranslationSource
        sentence={sentence}
        prompt={prompt}
        onWordAdded={onWordAdded}
        onWordRevision={onWordRevision}
      />
      <AnswerField
        value={answer}
        onChange={setAnswer}
        language={sentence.language}
        disabled={Boolean(result)}
        placeholder={`Write it in ${sentence.language}`}
        onSubmit={() => void submit()}
      />
      <CheckError message={error} />
      <TranslationFeedback result={result} gaveUp={gaveUp} sentence={sentence} />
      <TranslationActions
        gaveUp={gaveUp}
        result={result}
        verdict={verdict}
        answer={answer}
        checking={checking}
        canComeBackLater={canComeBackLater}
        onSubmit={() => void submit()}
        onGiveUp={giveUp}
        onGrade={onGrade}
      />
    </div>
  );
}

function verdictOf(result: VerifySentenceResponse | null): TranslationVerdict {
  if (result?.verdict) return result.verdict;
  if (result?.isCorrect) return "correct";
  return "incorrect";
}

function verdictTone(verdict: TranslationVerdict): VerdictTone {
  if (verdict === "incorrect") return "bad";
  if (verdict === "technicallyCorrect") return "warn";
  return "good";
}

function verdictTitle(gaveUp: boolean, verdict: TranslationVerdict) {
  if (gaveUp) return "I don’t know";
  if (verdict === "technicallyCorrect") return "Technically correct";
  if (verdict === "correct") return "Correct";
  return "Not quite";
}

function TranslationSource({
  sentence,
  prompt,
  onWordAdded,
  onWordRevision,
}: {
  sentence: PracticeSentence;
  prompt?: string;
  onWordAdded?: (word: string) => void;
  onWordRevision?: (word: string) => void;
}) {
  if (prompt) {
    return (
      <AlignedPrompt
        translation={prompt}
        original={sentence.original}
        alignment={sentence.alignment}
        focusStart={sentence.focusStart}
        focusLength={sentence.focusLength}
        language={sentence.language}
        onWordAdded={onWordAdded}
        onWordRevision={onWordRevision}
      />
    );
  }
  return (
    <HighlightedSentence
      text={sentence.original}
      focusStart={sentence.focusStart}
      focusLength={sentence.focusLength}
    />
  );
}

function CheckError({ message }: { message: string | null }) {
  if (!message) return null;
  return <p className="bad-text">{message}</p>;
}

function TranslationFeedback({
  result,
  gaveUp,
  sentence,
}: {
  result: VerifySentenceResponse | null;
  gaveUp: boolean;
  sentence: PracticeSentence;
}) {
  if (!result) return null;
  const tone = verdictTone(verdictOf(result));
  return (
    <VerdictBox tone={tone}>
      <VerdictHeading tone={tone} title={verdictTitle(gaveUp, verdictOf(result))} />
      <HighlightedSentence
        text={sentence.original}
        focusStart={sentence.focusStart}
        focusLength={sentence.focusLength}
        style={{ fontSize: 20 }}
      />
      <Explanation text={result.explanation} />
    </VerdictBox>
  );
}

function VerdictBox({ tone, children }: { tone: VerdictTone; children: ReactNode }) {
  if (tone === "bad") return <div className="feedback bad">{children}</div>;
  if (tone === "warn") return <div className="feedback warn">{children}</div>;
  return <div className="feedback good">{children}</div>;
}

function VerdictHeading({ tone, title }: { tone: VerdictTone; title: string }) {
  if (tone === "bad") return <h2 className="bad-text">{title}</h2>;
  if (tone === "warn") return <h2 className="warn-text">{title}</h2>;
  return <h2 className="good-text">{title}</h2>;
}

function Explanation({ text }: { text?: string | null }) {
  if (!text) return null;
  return <p>{text}</p>;
}

function TranslationActions({
  gaveUp,
  result,
  verdict,
  answer,
  checking,
  canComeBackLater,
  onSubmit,
  onGiveUp,
  onGrade,
}: {
  gaveUp: boolean;
  result: VerifySentenceResponse | null;
  verdict: TranslationVerdict;
  answer: string;
  checking: boolean;
  canComeBackLater: boolean;
  onSubmit: () => void;
  onGiveUp: () => void;
  onGrade: (outcome: LessonOutcome) => void;
}) {
  if (gaveUp) return <PrimaryButton label="Continue" onClick={() => onGrade("unknown")} />;
  if (result) return <GradedTranslation verdict={verdict} onGrade={onGrade} />;
  return (
    <div className="stack-tight">
      <PrimaryButton label="Check" onClick={onSubmit} disabled={!answer.trim()} loading={checking} />
      <PrimaryButton label="I don’t know" tone="quiet" onClick={onGiveUp} disabled={checking} />
      <ComeBackLater visible={canComeBackLater} disabled={checking} onPress={() => onGrade("later")} />
    </div>
  );
}

function ComeBackLater({ visible, disabled, onPress }: { visible: boolean; disabled: boolean; onPress: () => void }) {
  if (!visible) return null;
  return <PrimaryButton label="Come back later" tone="quiet" onClick={onPress} disabled={disabled} />;
}

function GradedTranslation({
  verdict,
  onGrade,
}: {
  verdict: TranslationVerdict;
  onGrade: (outcome: LessonOutcome) => void;
}) {
  if (verdict === "incorrect") {
    return (
      <div className="stack-tight">
        <PrimaryButton label="Try again later" onClick={() => onGrade("again")} />
        <PrimaryButton label="Skip" tone="quiet" onClick={() => onGrade("skip")} />
      </div>
    );
  }
  if (verdict === "technicallyCorrect") {
    return (
      <div className="stack-tight">
        <PrimaryButton label="Continue" onClick={() => onGrade("correct")} />
        <PrimaryButton label="Count as incorrect" tone="quiet" onClick={() => onGrade("again")} />
      </div>
    );
  }
  return (
    <div className="stack-tight">
      <PrimaryButton label="Continue" onClick={() => onGrade("correct")} />
    </div>
  );
}
