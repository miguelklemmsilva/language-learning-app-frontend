import { useState } from "react";
import { readError } from "../../api/client";
import { useAddVocabulary, useMarkForPractice, useVocabulary } from "../../api/vocabularyService";
import { PrimaryButton } from "../ui/PrimaryButton";
import { Icon } from "../ui/Icon";
import { alignedPromptParts, encodeWord, PromptPart } from "../../lib/text";
import { hasWord, sameWord } from "../../lib/words";
import { Language } from "../../types/api";

type AlignedPromptProps = {
  translation: string;
  original: string;
  alignment?: string | null;
  focusStart?: number | null;
  focusLength?: number | null;
  language: Language;
  onWordAdded?: (word: string) => void;
  onWordRevision?: (word: string) => void;
};

export function AlignedPrompt({
  translation,
  original,
  alignment,
  focusStart,
  focusLength,
  language,
  onWordAdded,
  onWordRevision,
}: AlignedPromptProps) {
  const vocabulary = useVocabulary(language);
  const addWords = useAddVocabulary(language, true);
  const markForPractice = useMarkForPractice(language);
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const [added, setAdded] = useState<string[]>([]);
  const [practiced, setPracticed] = useState<string[]>([]);
  const [pending, setPending] = useState<{ hint: string; action: "add" | "practice" } | null>(null);
  const [actionError, setActionError] = useState<{ hint: string; message: string } | null>(null);
  const parts = alignedPromptParts(translation, original, alignment, focusStart, focusLength);
  const selected = chosenPart(selectedIndex, parts);
  const hintable = parts.some((part) => part.hint);

  function owns(hint: string) {
    return hasWord(vocabulary.data ?? [], hint) || added.some((word) => sameWord(word, hint));
  }

  function storedWord(hint: string) {
    return (
      (vocabulary.data ?? []).find((word) => sameWord(word.word, hint))?.word ??
      added.find((word) => sameWord(word, hint)) ??
      ""
    );
  }

  async function add(hint: string) {
    const encoded = encodeWord(hint);
    if (!encoded || pending) return;
    setPending({ hint, action: "add" });
    setActionError(null);
    try {
      const saved = await addWords.mutateAsync([encoded]);
      if (saved.length === 0) {
        setActionError({ hint, message: `Couldn’t add “${hint}”.` });
        return;
      }
      setAdded((current) => [...current, ...saved]);
      saved.forEach((word) => onWordAdded?.(word));
    } catch (error) {
      setActionError({ hint, message: readError(error) });
    } finally {
      setPending(null);
    }
  }

  async function practice(hint: string) {
    const word = storedWord(hint);
    if (!word || pending) return;
    setPending({ hint, action: "practice" });
    setActionError(null);
    try {
      await markForPractice.mutateAsync(word);
      setPracticed((current) => [...current, word]);
      onWordRevision?.(word);
    } catch (error) {
      setActionError({ hint, message: readError(error) });
    } finally {
      setPending(null);
    }
  }

  return (
    <div className="stack">
      <HintHelp hintable={hintable} />
      <div className="prompt">
        {parts.map((part, index) => (
          <PromptToken
            key={`${part.text}-${index}`}
            part={part}
            open={selectedIndex === index}
            onPress={() => {
              setSelectedIndex((current) => {
                if (current === index) return null;
                return index;
              });
              setActionError(null);
            }}
          />
        ))}
      </div>
      <SelectedHint
        part={selected}
        checking={vocabulary.isLoading}
        unavailable={vocabulary.isError}
        owned={ownsHint(selected?.hint, owns)}
        justAdded={listHasHint(added, selected?.hint)}
        practiced={listHasHint(practiced, selected?.hint)}
        adding={pending?.hint === selected?.hint && pending?.action === "add"}
        practicing={pending?.hint === selected?.hint && pending?.action === "practice"}
        error={errorForHint(actionError, selected?.hint)}
        onAdd={() => {
          if (selected?.hint) void add(selected.hint);
        }}
        onPractice={() => {
          if (selected?.hint) void practice(selected.hint);
        }}
      />
    </div>
  );
}

function chosenPart(selectedIndex: number | null, parts: PromptPart[]) {
  if (selectedIndex === null) return null;
  return parts[selectedIndex] ?? null;
}

function ownsHint(hint: string | undefined, owns: (value: string) => boolean) {
  if (!hint) return false;
  return owns(hint);
}

function listHasHint(words: string[], hint: string | undefined) {
  if (!hint) return false;
  return words.some((word) => sameWord(word, hint));
}

function errorForHint(actionError: { hint: string; message: string } | null, hint?: string) {
  if (!hint || actionError?.hint !== hint) return null;
  return actionError.message;
}

function HintHelp({ hintable }: { hintable: boolean }) {
  if (!hintable) return null;
  return <p className="help">Tap a highlight for a hint.</p>;
}

function PromptToken({ part, open, onPress }: { part: PromptPart; open: boolean; onPress: () => void }) {
  if (!part.text.trim()) return null;
  if (!part.hint) return <PlainToken part={part} />;
  return <HintToken part={part} open={open} onPress={onPress} />;
}

function PlainToken({ part }: { part: PromptPart }) {
  if (part.practice) return <span className="prompt-word practice-word">{part.text}</span>;
  return <span className="prompt-word">{part.text}</span>;
}

function HintToken({ part, open, onPress }: { part: PromptPart; open: boolean; onPress: () => void }) {
  if (open && part.practice) {
    return (
      <button type="button" className="hint-word open practice-word" aria-pressed onClick={onPress}>
        {part.text}
      </button>
    );
  }
  if (open) {
    return (
      <button type="button" className="hint-word open" aria-pressed onClick={onPress}>
        {part.text}
      </button>
    );
  }
  if (part.practice) {
    return (
      <button type="button" className="hint-word practice-word" aria-pressed={false} onClick={onPress}>
        {part.text}
      </button>
    );
  }
  return (
    <button type="button" className="hint-word" aria-pressed={false} onClick={onPress}>
      {part.text}
    </button>
  );
}

function SelectedHint({
  part,
  checking,
  unavailable,
  owned,
  justAdded,
  practiced,
  adding,
  practicing,
  error,
  onAdd,
  onPractice,
}: {
  part: PromptPart | null;
  checking: boolean;
  unavailable: boolean;
  owned: boolean;
  justAdded: boolean;
  practiced: boolean;
  adding: boolean;
  practicing: boolean;
  error: string | null;
  onAdd: () => void;
  onPractice: () => void;
}) {
  if (!part?.hint) return null;
  return (
    <HintCard
      source={part.text}
      hint={part.hint}
      checking={checking}
      unavailable={unavailable}
      owned={owned}
      justAdded={justAdded}
      practiced={practiced}
      adding={adding}
      practicing={practicing}
      error={error}
      onAdd={onAdd}
      onPractice={onPractice}
    />
  );
}

function HintCard({
  source,
  hint,
  checking,
  unavailable,
  owned,
  justAdded,
  practiced,
  adding,
  practicing,
  error,
  onAdd,
  onPractice,
}: {
  source: string;
  hint: string;
  checking: boolean;
  unavailable: boolean;
  owned: boolean;
  justAdded: boolean;
  practiced: boolean;
  adding: boolean;
  practicing: boolean;
  error: string | null;
  onAdd: () => void;
  onPractice: () => void;
}) {
  const busy = adding || practicing;

  return (
    <div className="hint-card">
      <p className="kicker accent">Hint</p>
      <p className="sentence" style={{ fontSize: 22 }}>
        {source}
        <span className="muted"> → </span>
        {hint}
      </p>
      <HintBody
        checking={checking}
        unavailable={unavailable}
        owned={owned}
        justAdded={justAdded}
        practiced={practiced}
        busy={busy}
        adding={adding}
        practicing={practicing}
        onAdd={onAdd}
        onPractice={onPractice}
      />
      <HintError message={error} />
    </div>
  );
}

function HintBody({
  checking,
  unavailable,
  owned,
  justAdded,
  practiced,
  busy,
  adding,
  practicing,
  onAdd,
  onPractice,
}: {
  checking: boolean;
  unavailable: boolean;
  owned: boolean;
  justAdded: boolean;
  practiced: boolean;
  busy: boolean;
  adding: boolean;
  practicing: boolean;
  onAdd: () => void;
  onPractice: () => void;
}) {
  if (checking) return <p className="muted">Checking your words…</p>;
  if (unavailable) return <p className="bad-text">Couldn’t check your words.</p>;
  if (owned) {
    return (
      <div className="stack-tight">
        <OwnedLabel justAdded={justAdded} />
        <PracticeOffer practiced={practiced} busy={busy} practicing={practicing} onPractice={onPractice} />
      </div>
    );
  }
  return <PrimaryButton label="Add to my words" onClick={onAdd} disabled={busy} loading={adding} />;
}

function OwnedLabel({ justAdded }: { justAdded: boolean }) {
  if (justAdded) {
    return (
      <div className="status-row good-text">
        <Icon name="check" size={18} />
        <span>Added to your words</span>
      </div>
    );
  }
  return (
    <div className="status-row good-text">
      <Icon name="check" size={18} />
      <span>Already in your words</span>
    </div>
  );
}

function PracticeOffer({
  practiced,
  busy,
  practicing,
  onPractice,
}: {
  practiced: boolean;
  busy: boolean;
  practicing: boolean;
  onPractice: () => void;
}) {
  if (practiced) {
    return (
      <div className="status-row">
        <Icon name="refresh" size={18} />
        <strong>Marked for more practice</strong>
      </div>
    );
  }
  return (
    <>
      <PrimaryButton label="Practice this more" onClick={onPractice} disabled={busy} loading={practicing} />
      <p className="help">Gives it a low score so you review it sooner.</p>
    </>
  );
}

function HintError({ message }: { message: string | null }) {
  if (!message) return null;
  return <p className="bad-text">{message}</p>;
}
