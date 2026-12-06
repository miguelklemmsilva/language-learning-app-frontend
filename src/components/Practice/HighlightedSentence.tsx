import { CSSProperties } from "react";
import { highlightedParts, originalFocusRanges, TextRange } from "../../lib/text";

type HighlightedSentenceProps = {
  text: string;
  focusStart?: number | null;
  focusLength?: number | null;
  ranges?: TextRange[];
  className?: string;
  style?: CSSProperties;
};

export function HighlightedSentence({
  text,
  focusStart,
  focusLength,
  ranges,
  className = "sentence",
  style,
}: HighlightedSentenceProps) {
  const parts = highlightedParts(text, ranges ?? originalFocusRanges(text, focusStart, focusLength));

  return (
    <p className={className} style={style}>
      {parts.map((part, index) => (
        <SentencePart key={index} text={part.text} practice={part.practice} />
      ))}
    </p>
  );
}

function SentencePart({ text, practice }: { text: string; practice: boolean }) {
  if (practice) return <span className="practice-word">{text}</span>;
  return <span>{text}</span>;
}
