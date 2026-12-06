type ButtonTone = "primary" | "danger" | "quiet";

type PrimaryButtonProps = {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  loading?: boolean;
  tone?: ButtonTone;
};

export function PrimaryButton({
  label,
  onClick,
  disabled = false,
  loading = false,
  tone = "primary",
}: PrimaryButtonProps) {
  return (
    <button
      type="button"
      className={`primary-button tone-${tone}`}
      disabled={disabled || loading}
      onClick={onClick}
    >
      <ButtonFace loading={loading} label={label} tone={tone} />
    </button>
  );
}

function ButtonFace({ loading, label, tone }: { loading: boolean; label: string; tone: ButtonTone }) {
  if (!loading) return <>{label}</>;
  if (tone === "quiet") return <span className="spinner small" />;
  return <span className="spinner small on-primary" />;
}
