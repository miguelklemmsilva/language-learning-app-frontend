import { CSSProperties } from "react";
import { translationFocusRanges } from "../../lib/text";
import { HighlightedSentence } from "./HighlightedSentence";

type SentenceTranslationProps = {
  original: string;
  translation?: string | null;
  alignment?: string | null;
  focusStart?: number | null;
  focusLength?: number | null;
  className?: string;
  style?: CSSProperties;
};

export function SentenceTranslation({
  original,
  translation,
  alignment,
  focusStart,
  focusLength,
  className = "muted",
  style,
}: SentenceTranslationProps) {
  if (!translation) return null;

  return (
    <HighlightedSentence
      text={translation}
      ranges={translationFocusRanges(original, alignment, focusStart, focusLength)}
      className={className}
      style={style}
    />
  );
}
