type ChoiceChipProps = {
  label: string;
  selected: boolean;
  onClick: () => void;
  disabled?: boolean;
};

export function ChoiceChip({ label, selected, onClick, disabled = false }: ChoiceChipProps) {
  if (selected) {
    return (
      <button type="button" className="chip selected" disabled={disabled} onClick={onClick}>
        {label}
      </button>
    );
  }

  return (
    <button type="button" className="chip" disabled={disabled} onClick={onClick}>
      {label}
    </button>
  );
}
