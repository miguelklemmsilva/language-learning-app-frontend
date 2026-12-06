import { useEffect, useRef, useState } from "react";
import { Language } from "../../types/api";

const charactersByLanguage: Partial<Record<Language, string[]>> = {
  [Language.German]: ["ä", "ö", "ü", "ß"],
  [Language.Spanish]: ["á", "é", "í", "ñ", "ó", "ú", "¿", "¡"],
  [Language.Portuguese]: ["á", "ã", "â", "à", "ç", "é", "ê", "í", "ó", "ô", "õ", "ú"],
  [Language.Italian]: ["à", "è", "é", "ì", "ò", "ù"],
  [Language.French]: ["à", "â", "æ", "ç", "é", "è", "ê", "ë", "î", "ï", "ô", "œ", "ù", "û", "ü"],
};

type AnswerFieldProps = {
  value: string;
  onChange: (value: string) => void;
  language: Language;
  disabled?: boolean;
  placeholder: string;
  onSubmit?: () => void;
};

export function AnswerField({
  value,
  onChange,
  language,
  disabled = false,
  placeholder,
  onSubmit,
}: AnswerFieldProps) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const caretRef = useRef<number | null>(null);
  const [uppercase, setUppercase] = useState(false);
  const characters = charactersByLanguage[language] ?? [];

  useEffect(() => {
    const textarea = textareaRef.current;
    const caret = caretRef.current;
    if (!textarea || caret === null) return;
    caretRef.current = null;
    textarea.focus();
    textarea.selectionStart = caret;
    textarea.selectionEnd = caret;
  }, [value]);

  function insert(character: string) {
    const textarea = textareaRef.current;
    if (!textarea || disabled) return;
    const start = textarea.selectionStart ?? value.length;
    const end = textarea.selectionEnd ?? value.length;
    caretRef.current = start + character.length;
    onChange(value.slice(0, start) + character + value.slice(end));
  }

  return (
    <div className="stack-tight">
      <textarea
        ref={textareaRef}
        className="answer"
        value={value}
        disabled={disabled}
        placeholder={placeholder}
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
        onChange={(event) => onChange(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
            event.preventDefault();
            onSubmit?.();
          }
        }}
      />
      <AccentBar
        characters={characters}
        uppercase={uppercase}
        disabled={disabled}
        onToggle={() => setUppercase((current) => !current)}
        onInsert={insert}
      />
    </div>
  );
}

function AccentBar({
  characters,
  uppercase,
  disabled,
  onToggle,
  onInsert,
}: {
  characters: string[];
  uppercase: boolean;
  disabled: boolean;
  onToggle: () => void;
  onInsert: (character: string) => void;
}) {
  if (characters.length === 0) return null;
  return (
    <div className="accent-row">
      <CaseToggle uppercase={uppercase} disabled={disabled} onToggle={onToggle} />
      {characters.map((character) => (
        <AccentKey key={character} character={character} uppercase={uppercase} disabled={disabled} onInsert={onInsert} />
      ))}
    </div>
  );
}

function CaseToggle({ uppercase, disabled, onToggle }: { uppercase: boolean; disabled: boolean; onToggle: () => void }) {
  if (uppercase) {
    return (
      <button
        type="button"
        className="chip selected accent-key"
        aria-pressed
        aria-label="Use lowercase accents"
        disabled={disabled}
        onMouseDown={(event) => event.preventDefault()}
        onClick={onToggle}
      >
        abc
      </button>
    );
  }
  return (
    <button
      type="button"
      className="chip accent-key"
      aria-pressed={false}
      aria-label="Use uppercase accents"
      disabled={disabled}
      onMouseDown={(event) => event.preventDefault()}
      onClick={onToggle}
    >
      ABC
    </button>
  );
}

function AccentKey({
  character,
  uppercase,
  disabled,
  onInsert,
}: {
  character: string;
  uppercase: boolean;
  disabled: boolean;
  onInsert: (character: string) => void;
}) {
  if (uppercase) {
    const shown = character.toUpperCase();
    return (
      <button
        type="button"
        className="chip accent-key"
        disabled={disabled}
        aria-label={`Insert ${shown}`}
        onMouseDown={(event) => event.preventDefault()}
        onClick={() => onInsert(shown)}
      >
        {shown}
      </button>
    );
  }
  return (
    <button
      type="button"
      className="chip accent-key"
      disabled={disabled}
      aria-label={`Insert ${character}`}
      onMouseDown={(event) => event.preventDefault()}
      onClick={() => onInsert(character)}
    >
      {character}
    </button>
  );
}
