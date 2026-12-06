import { render, screen } from "@testing-library/react";
import { HighlightedSentence } from "../components/Practice/HighlightedSentence";
import { alignedPromptParts, highlightedParts, translationFocusRanges } from "./text";

const sentence = "Ayer comí pizza.";
const translation = "Yesterday I ate pizza.";
const alignment = "0:3-0:8 5:8-12:14 10:14-16:20";

test("highlights the inflected practice word, not the dictionary form", () => {
  const parts = highlightedParts(sentence, [{ start: 5, end: 8 }]);
  expect(parts).toEqual([
    { text: "Ayer ", practice: false },
    { text: "comí", practice: true },
    { text: " pizza.", practice: false },
  ]);
});

test("marks the English word that the practice form translates to", () => {
  const ranges = translationFocusRanges(sentence, alignment, 5, 4);
  expect(translation.slice(ranges[0].start, ranges[0].end + 1)).toBe("ate");

  const parts = alignedPromptParts(translation, sentence, alignment, 5, 4);
  expect(parts.find((part) => part.text === "ate")?.practice).toBe(true);
  expect(parts.find((part) => part.text === "Yesterday")?.practice).toBe(false);
});

test("renders the practice word as its own highlight", () => {
  render(<HighlightedSentence text={sentence} focusStart={5} focusLength={4} />);
  expect(screen.getByText("comí")).toHaveClass("practice-word");
  const plain = screen.getByText("Ayer");
  expect(plain).not.toHaveClass("practice-word");
  expect(plain.textContent).toBe("Ayer ");
});
