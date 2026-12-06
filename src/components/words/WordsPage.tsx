import { ReactNode, useEffect, useMemo, useRef, useState } from "react";
import { useUserData } from "../../api/userService";
import { useAddVocabulary, useCategories, useRemoveVocabulary, useVocabulary } from "../../api/vocabularyService";
import { readError } from "../../api/client";
import { LoadingScreen } from "../../routes/LoadingScreen";
import { PrimaryButton } from "../ui/PrimaryButton";
import { ChoiceChip } from "../ui/ChoiceChip";
import { Modal } from "../ui/Modal";
import { Icon } from "../ui/Icon";
import { WordRow } from "./WordRow";
import { languageInfo } from "../../constants/languages";
import { cleanAnswer, encodeWord } from "../../lib/text";
import { dueWords, hasWord, sameWord, sortWords, WordSort } from "../../lib/words";
import { Category, Word } from "../../types/api";

const SORTS: { id: WordSort; label: string }[] = [
  { id: "due", label: "Due" },
  { id: "box", label: "Box" },
  { id: "alpha", label: "A–Z" },
];

export default function WordsPage() {
  const { data, isLoading } = useUserData();
  const language = data?.user.activeLanguage;
  const info = languageInfo(language);
  const vocabulary = useVocabulary(language);
  const removeWord = useRemoveVocabulary(language);
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<WordSort>("due");
  const [dueOnly, setDueOnly] = useState(false);
  const [adding, setAdding] = useState(false);

  const words = useMemo(() => {
    const source = vocabulary.data ?? [];
    const filtered = source.filter((word) => {
      const matchesQuery = word.word.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase());
      return matchesQuery && (!dueOnly || word.minutesUntilDue <= 0);
    });
    return sortWords(filtered, sort);
  }, [vocabulary.data, query, dueOnly, sort]);

  function confirmDelete(word: Word) {
    const confirmed = window.confirm(`Remove “${word.word}”? It will leave your review schedule.`);
    if (confirmed) removeWord.mutate(word.word);
  }

  if (isLoading || vocabulary.isLoading) return <LoadingScreen />;

  const dueCount = dueWords(vocabulary.data ?? []).length;

  return (
    <div className="page">
      <div className="spread">
        <div>
          <h1 className="title">{info?.label ?? "Words"}</h1>
          <p className="muted">
            {vocabulary.data?.length ?? 0} words · {dueCount} due
          </p>
        </div>
        <button type="button" className="add-button" onClick={() => setAdding(true)}>
          <Icon name="add" size={22} />
          Add
        </button>
      </div>
      <input
        className="search"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        placeholder="Search words"
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
      />
      <div className="wrap">
        {SORTS.map((item) => (
          <ChoiceChip key={item.id} label={item.label} selected={sort === item.id} onClick={() => setSort(item.id)} />
        ))}
        <ChoiceChip label="Due only" selected={dueOnly} onClick={() => setDueOnly((value) => !value)} />
        <button type="button" className="chip" onClick={() => void vocabulary.refetch()}>
          Refresh
        </button>
      </div>
      <RemoveError failed={removeWord.isError} error={removeWord.error} />
      <WordList words={words} failed={vocabulary.isError} onDelete={confirmDelete} />
      <AddWordsModal
        open={adding}
        languageName={info?.label ?? "this language"}
        existing={vocabulary.data ?? []}
        onClose={() => setAdding(false)}
      />
    </div>
  );
}

function RemoveError({ failed, error }: { failed: boolean; error: unknown }) {
  if (!failed) return null;
  return <p className="bad-text">{readError(error)}</p>;
}

function WordList({ words, failed, onDelete }: { words: Word[]; failed: boolean; onDelete: (word: Word) => void }) {
  if (words.length === 0) return <EmptyWordList failed={failed} />;
  return (
    <div className="stack-tight">
      {words.map((word) => (
        <WordRow key={word.word} word={word} onDelete={onDelete} />
      ))}
    </div>
  );
}

function EmptyWordList({ failed }: { failed: boolean }) {
  if (failed) return <p className="muted">Could not load your words.</p>;
  return <p className="muted">No words match.</p>;
}

type AddSource = "typed" | "dictionary";

function AddWordsModal({
  open,
  languageName,
  existing,
  onClose,
}: {
  open: boolean;
  languageName: string;
  existing: Word[];
  onClose: () => void;
}) {
  const { data } = useUserData();
  const language = data?.user.activeLanguage;
  const categories = useCategories(language);
  const addWords = useAddVocabulary(language);
  const [text, setText] = useState("");
  const [category, setCategory] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [messageTone, setMessageTone] = useState<"success" | "danger">("success");
  const [messageSource, setMessageSource] = useState<AddSource>("typed");
  const [pending, setPending] = useState<{ word: string; source: AddSource } | null>(null);
  const [failed, setFailed] = useState<{ word: string; note: string } | null>(null);
  const [saved, setSaved] = useState<string[]>([]);
  const pendingLock = useRef(false);
  const requestId = useRef(0);
  const selected = categories.data?.find((item) => item.name === category);
  const phrase = cleanAnswer(text.toLocaleLowerCase());
  const phraseOwned = phrase.length > 0 && isOwned(phrase, existing, saved);
  const typedPending = pending?.source === "typed";

  useEffect(() => {
    if (open) return;
    requestId.current += 1;
    setText("");
    setCategory(null);
    setMessage(null);
    setPending(null);
    setFailed(null);
    setSaved([]);
    pendingLock.current = false;
  }, [open]);

  function showMessage(source: AddSource, tone: "success" | "danger", next: string) {
    setMessageSource(source);
    setMessageTone(tone);
    setMessage(next);
  }

  async function submit(display: string, source: AddSource) {
    const encoded = encodeWord(display);
    if (!encoded || pendingLock.current || isOwned(display, existing, saved)) return;
    const label = submittedLabel(source, display);
    const id = requestId.current + 1;
    requestId.current = id;
    pendingLock.current = true;
    setPending({ word: display, source });
    setFailed(null);
    setMessage(null);
    try {
      const added = await addWords.mutateAsync([encoded]);
      if (requestId.current !== id) return;
      if (added.length === 0) {
        setFailed({ word: display, note: "Not a word" });
        showMessage(source, "danger", `“${label}” isn’t a ${languageName} word or phrase, so it wasn’t added.`);
        return;
      }
      setSaved((current) => [...current, ...added]);
      setFailed(null);
      if (source === "typed") {
        setText("");
        showMessage("typed", "success", `Added “${added[0]}”`);
      }
    } catch (error) {
      if (requestId.current !== id) return;
      setFailed({ word: display, note: "Not added" });
      showMessage(source, "danger", readError(error));
    } finally {
      if (requestId.current === id) {
        pendingLock.current = false;
        setPending(null);
      }
    }
  }

  return (
    <Modal open={open} title="Add a word" onClose={onClose}>
      <p className="muted">Add one {languageName} word or phrase at a time. Spaces stay part of the phrase.</p>
      <TypedEntry owned={phraseOwned} pending={typedPending}>
        <input
          value={text}
          onChange={(event) => {
            setText(event.target.value);
            setMessage(null);
            setFailed(null);
          }}
          placeholder="word or phrase"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          disabled={pending !== null}
          aria-label="Word or phrase"
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              void submit(text, "typed");
            }
          }}
        />
        <TypedPendingMark pending={typedPending} />
        <TypedOwnedMark owned={phraseOwned} />
      </TypedEntry>
      <AlreadyListed owned={phraseOwned} />
      <PrimaryButton
        label="Add word"
        onClick={() => void submit(text, "typed")}
        disabled={phrase.length === 0 || phraseOwned || pending !== null}
        loading={typedPending}
      />
      <AddStatus message={message} tone={messageTone} source={messageSource} expected="typed" />
      <h3 className="section-title">Dictionary</h3>
      <div className="stack-tight">
        <p className="kicker">Sections</p>
        <div className="wrap">
          {(categories.data ?? []).map((item) => (
            <ChoiceChip
              key={item.name}
              label={item.name}
              selected={category === item.name}
              disabled={pending !== null}
              onClick={() => setCategory(item.name)}
            />
          ))}
        </div>
      </div>
      <DictionaryBrowser
        loading={categories.isLoading}
        failed={categories.isError}
        selected={selected}
        message={message}
        messageTone={messageTone}
        messageSource={messageSource}
        existing={existing}
        saved={saved}
        pending={pending}
        failedWord={failed}
        onSubmit={(word) => void submit(word, "dictionary")}
      />
    </Modal>
  );
}

function submittedLabel(source: AddSource, display: string) {
  if (source === "dictionary") return display.trim();
  return cleanAnswer(display.toLocaleLowerCase());
}

function isOwned(candidate: string, existing: Word[], saved: string[]) {
  return hasWord(existing, candidate) || saved.some((word) => sameWord(word, candidate));
}

function TypedEntry({ owned, pending, children }: { owned: boolean; pending: boolean; children: ReactNode }) {
  if (owned && pending) return <div className="entry owned pending">{children}</div>;
  if (owned) return <div className="entry owned">{children}</div>;
  if (pending) return <div className="entry pending">{children}</div>;
  return <div className="entry">{children}</div>;
}

function TypedPendingMark({ pending }: { pending: boolean }) {
  if (!pending) return null;
  return <span className="spinner small" />;
}

function TypedOwnedMark({ owned }: { owned: boolean }) {
  if (!owned) return null;
  return <Icon name="check" size={22} />;
}

function AlreadyListed({ owned }: { owned: boolean }) {
  if (!owned) return null;
  return <p className="good-text">Already in your list</p>;
}

function AddStatus({
  message,
  tone,
  source,
  expected,
}: {
  message: string | null;
  tone: "success" | "danger";
  source: AddSource;
  expected: AddSource;
}) {
  if (!message || source !== expected) return null;
  if (tone === "success") return <p className="good-text">{message}</p>;
  return <p className="bad-text">{message}</p>;
}

function DictionaryBrowser({
  loading,
  failed,
  selected,
  message,
  messageTone,
  messageSource,
  existing,
  saved,
  pending,
  failedWord,
  onSubmit,
}: {
  loading: boolean;
  failed: boolean;
  selected: Category | undefined;
  message: string | null;
  messageTone: "success" | "danger";
  messageSource: AddSource;
  existing: Word[];
  saved: string[];
  pending: { word: string; source: AddSource } | null;
  failedWord: { word: string; note: string } | null;
  onSubmit: (word: string) => void;
}) {
  if (loading) return <p className="muted">Loading dictionary…</p>;
  if (failed) return <p className="bad-text">The dictionary could not be loaded.</p>;
  return (
    <DictionarySection
      selected={selected}
      message={message}
      messageTone={messageTone}
      messageSource={messageSource}
      existing={existing}
      saved={saved}
      pending={pending}
      failedWord={failedWord}
      onSubmit={onSubmit}
    />
  );
}

function DictionarySection({
  selected,
  message,
  messageTone,
  messageSource,
  existing,
  saved,
  pending,
  failedWord,
  onSubmit,
}: {
  selected: Category | undefined;
  message: string | null;
  messageTone: "success" | "danger";
  messageSource: AddSource;
  existing: Word[];
  saved: string[];
  pending: { word: string; source: AddSource } | null;
  failedWord: { word: string; note: string } | null;
  onSubmit: (word: string) => void;
}) {
  if (!selected) {
    return (
      <div className="section-card">
        <p className="muted">Choose a section above to see its words.</p>
      </div>
    );
  }
  return (
    <div className="section-card">
      <div>
        <h4 className="section-title" style={{ fontSize: 18 }}>
          Words in {selected.name}
        </h4>
        <SectionCount count={selected.words.length} />
      </div>
      <AddStatus message={message} tone={messageTone} source={messageSource} expected="dictionary" />
      <SectionWords
        words={selected.words}
        existing={existing}
        saved={saved}
        pending={pending}
        failedWord={failedWord}
        onSubmit={onSubmit}
      />
    </div>
  );
}

function SectionCount({ count }: { count: number }) {
  if (count === 1) return <p className="muted">{count} word · tap one to add it</p>;
  return <p className="muted">{count} words · tap one to add it</p>;
}

function SectionWords({
  words,
  existing,
  saved,
  pending,
  failedWord,
  onSubmit,
}: {
  words: Category["words"];
  existing: Word[];
  saved: string[];
  pending: { word: string; source: AddSource } | null;
  failedWord: { word: string; note: string } | null;
  onSubmit: (word: string) => void;
}) {
  if (words.length === 0) return <p className="muted">This section has no words.</p>;
  return (
    <div className="wrap">
      {words.map((item) => {
        const owned = isOwned(item.word, existing, saved);
        const addingWord = pending !== null && sameWord(pending.word, item.word);
        const rejected = !owned && !addingWord && failedWord !== null && sameWord(failedWord.word, item.word);
        return (
          <DictionaryWordChip
            key={item.word}
            word={item.word}
            owned={owned}
            pending={addingWord}
            disabled={pending !== null}
            note={chipNote(owned, rejected, failedWord)}
            onClick={() => onSubmit(item.word)}
          />
        );
      })}
    </div>
  );
}

function chipNote(owned: boolean, rejected: boolean, failed: { note: string } | null) {
  if (owned) return "Added";
  if (rejected && failed) return failed.note;
  return null;
}

function DictionaryWordChip({
  word,
  owned,
  pending,
  disabled,
  note,
  onClick,
}: {
  word: string;
  owned: boolean;
  pending: boolean;
  disabled: boolean;
  note: string | null;
  onClick: () => void;
}) {
  if (owned && pending) return <OwnedPendingChip word={word} note={note} onClick={onClick} />;
  if (pending) return <PendingChip word={word} disabled={disabled} note={note} onClick={onClick} />;
  if (owned) return <OwnedChip word={word} note={note} onClick={onClick} />;
  if (note) return <FailedChip word={word} disabled={disabled} note={note} onClick={onClick} />;
  return <AvailableChip word={word} disabled={disabled} onClick={onClick} />;
}

function OwnedPendingChip({ word, note, onClick }: { word: string; note: string | null; onClick: () => void }) {
  return (
    <button type="button" className="chip word-chip owned pending" disabled aria-label={`${word}, added to your list`} onClick={onClick}>
      <span className="spinner small" />
      <span>{word}</span>
      <ChipNote owned note={note} />
    </button>
  );
}

function PendingChip({
  word,
  disabled,
  note,
  onClick,
}: {
  word: string;
  disabled: boolean;
  note: string | null;
  onClick: () => void;
}) {
  return (
    <button type="button" className="chip word-chip pending" disabled={disabled} aria-label={`Adding ${word}`} onClick={onClick}>
      <span className="spinner small" />
      <span>{word}</span>
      <ChipNote owned={false} note={note} />
    </button>
  );
}

function OwnedChip({ word, note, onClick }: { word: string; note: string | null; onClick: () => void }) {
  return (
    <button type="button" className="chip word-chip owned" disabled aria-label={`${word}, added to your list`} onClick={onClick}>
      <Icon name="check" size={16} />
      <span>{word}</span>
      <ChipNote owned note={note} />
    </button>
  );
}

function FailedChip({
  word,
  disabled,
  note,
  onClick,
}: {
  word: string;
  disabled: boolean;
  note: string;
  onClick: () => void;
}) {
  return (
    <button type="button" className="chip word-chip failed" disabled={disabled} aria-label={`${word}, ${note}`} onClick={onClick}>
      <Icon name="alert" size={16} />
      <span>{word}</span>
      <ChipNote owned={false} note={note} />
    </button>
  );
}

function AvailableChip({ word, disabled, onClick }: { word: string; disabled: boolean; onClick: () => void }) {
  return (
    <button type="button" className="chip word-chip" disabled={disabled} aria-label={`Add ${word}`} onClick={onClick}>
      <Icon name="add" size={16} />
      <span>{word}</span>
    </button>
  );
}

function ChipNote({ owned, note }: { owned: boolean; note: string | null }) {
  if (!note) return null;
  if (owned) return <span className="good-text">{note}</span>;
  return <span className="bad-text">{note}</span>;
}
