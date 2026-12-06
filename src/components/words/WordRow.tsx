import { Icon } from "../ui/Icon";
import { formatMinutes } from "../../lib/text";
import { Word } from "../../types/api";

type WordRowProps = {
  word: Word;
  onDelete?: (word: Word) => void;
};

export function WordRow({ word, onDelete }: WordRowProps) {
  const due = word.minutesUntilDue <= 0;

  return (
    <div className="word-row">
      <div className="word-copy">
        <strong>{word.word}</strong>
        <span>
          <BoxLabel boxNumber={word.boxNumber} />
          <CategoryLabel category={word.category} />
          {" · "}
          {formatMinutes(word.minutesUntilDue)}
        </span>
      </div>
      <DuePill due={due} />
      <DeleteWord word={word} onDelete={onDelete} />
    </div>
  );
}

function BoxLabel({ boxNumber }: { boxNumber: number }) {
  if (boxNumber > 0) return <>{`Box ${boxNumber}`}</>;
  return <>New</>;
}

function CategoryLabel({ category }: { category?: string | null }) {
  if (!category) return null;
  return <>{` · ${category}`}</>;
}

function DuePill({ due }: { due: boolean }) {
  if (!due) return null;
  return <span className="pill">Due</span>;
}

function DeleteWord({ word, onDelete }: { word: Word; onDelete?: (word: Word) => void }) {
  if (!onDelete) return null;
  return (
    <button type="button" className="icon-button bad-text" aria-label={`Remove ${word.word}`} onClick={() => onDelete(word)}>
      <Icon name="trash" size={20} />
    </button>
  );
}
