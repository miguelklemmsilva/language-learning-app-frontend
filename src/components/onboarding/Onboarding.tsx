import { ReactNode, useEffect, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { readError } from "../../api/client";
import { useSaveLanguage } from "../../api/userService";
import { LANGUAGES, languageInfo, CountryInfo } from "../../constants/languages";
import { PrimaryButton } from "../ui/PrimaryButton";
import { Icon } from "../ui/Icon";
import { Language, Proficiency } from "../../types/api";

const LEVELS = [Proficiency.Beginner, Proficiency.Intermediate, Proficiency.Advanced];

export function OnboardingLanguage() {
  const navigate = useNavigate();
  const [selected, setSelected] = useState<Language | null>(null);

  return (
    <div className="stack">
      <h1 className="title">Choose your language</h1>
      <div className="choice-grid">
        {LANGUAGES.map((item) => (
          <ChoiceCard
            key={item.language}
            selected={selected === item.language}
            onClick={() => setSelected(item.language)}
          >
            <span className="flag-lg">{item.flag}</span>
            {item.label}
          </ChoiceCard>
        ))}
      </div>
      <PrimaryButton
        label="Continue"
        disabled={selected === null}
        onClick={() => {
          if (selected) navigate(`/onboarding/level?language=${encodeURIComponent(selected)}`);
        }}
      />
    </div>
  );
}

export function OnboardingLevel() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const language = params.get("language") as Language | null;
  const info = languageInfo(language);
  const [selected, setSelected] = useState<Proficiency | null>(null);

  if (!info) {
    return (
      <div className="stack">
        <h1 className="title">That language is not available.</h1>
        <PrimaryButton label="Back" onClick={() => navigate("/onboarding", { replace: true })} />
      </div>
    );
  }

  return (
    <div className="stack">
      <h1 className="title">How comfortable are you?</h1>
      <div className="stack-tight">
        {LEVELS.map((level) => (
          <ChoiceCard key={level} selected={selected === level} onClick={() => setSelected(level)}>
            {level}
          </ChoiceCard>
        ))}
      </div>
      <PrimaryButton
        label="Continue"
        disabled={selected === null}
        onClick={() => {
          if (selected && language) {
            navigate(
              `/onboarding/country?language=${encodeURIComponent(language)}&proficiency=${encodeURIComponent(selected)}`
            );
          }
        }}
      />
    </div>
  );
}

export function OnboardingCountry() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const language = params.get("language") as Language | null;
  const proficiency = (params.get("proficiency") as Proficiency | null) || Proficiency.Beginner;
  const info = languageInfo(language);
  const countries = info?.countries ?? [];
  const saveLanguage = useSaveLanguage();
  const [selected, setSelected] = useState<string | null>(null);
  const started = useRef(false);

  async function save(country: string) {
    if (!language) return;
    try {
      await saveLanguage.mutateAsync({
        language,
        proficiency,
        country,
        translation: true,
        listening: true,
        speaking: true,
      });
      navigate("/home", { replace: true });
    } catch {
      // The button stays available so the save can be tried again.
    }
  }

  useEffect(() => {
    const onlyCountry = singleCountry(countries);
    if (!onlyCountry || started.current || !language) return;
    started.current = true;
    void save(onlyCountry.name);
    // Save once when this language has a single country.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [language]);

  if (!info || !language) {
    return (
      <div className="stack">
        <h1 className="title">That language is not available.</h1>
        <PrimaryButton label="Back" onClick={() => navigate("/onboarding", { replace: true })} />
      </div>
    );
  }

  if (countries.length <= 1) {
    return (
      <div className="stack">
        <SingleCountrySave
          failed={saveLanguage.isError}
          pending={saveLanguage.isPending}
          error={saveLanguage.error}
          country={singleCountry(countries)}
          onRetry={(name) => void save(name)}
        />
      </div>
    );
  }

  return (
    <div className="stack">
      <h1 className="title">Where will you learn from?</h1>
      <div className="choice-grid">
        {countries.map((country) => (
          <ChoiceCard
            key={country.name}
            selected={selected === country.name}
            onClick={() => setSelected(country.name)}
          >
            <span className="flag-lg">{country.flag}</span>
            {country.name}
          </ChoiceCard>
        ))}
      </div>
      <FinishButton
        pending={saveLanguage.isPending}
        selected={selected}
        onFinish={() => {
          if (selected) void save(selected);
        }}
      />
      <SaveError failed={saveLanguage.isError} error={saveLanguage.error} />
    </div>
  );
}

function singleCountry(countries: CountryInfo[]) {
  if (countries.length === 1) return countries[0];
  return undefined;
}

function ChoiceCard({
  selected,
  onClick,
  children,
}: {
  selected: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  if (selected) {
    return (
      <button type="button" className="choice-card selected" onClick={onClick}>
        <span className="check">
          <Icon name="check" size={24} />
        </span>
        {children}
      </button>
    );
  }
  return (
    <button type="button" className="choice-card" onClick={onClick}>
      {children}
    </button>
  );
}

function SingleCountrySave({
  failed,
  pending,
  error,
  country,
  onRetry,
}: {
  failed: boolean;
  pending: boolean;
  error: unknown;
  country: CountryInfo | undefined;
  onRetry: (name: string) => void;
}) {
  if (failed && country) {
    return (
      <>
        <h1 className="title">Could not save your language.</h1>
        <p className="bad-text">{readError(error)}</p>
        <PrimaryButton label="Try again" onClick={() => onRetry(country.name)} loading={pending} />
      </>
    );
  }
  if (failed) {
    return (
      <>
        <h1 className="title">Could not save your language.</h1>
        <p className="bad-text">{readError(error)}</p>
        <span className="spinner" />
      </>
    );
  }
  return (
    <>
      <h1 className="title">Saving your preferences…</h1>
      <span className="spinner" />
    </>
  );
}

function FinishButton({
  pending,
  selected,
  onFinish,
}: {
  pending: boolean;
  selected: string | null;
  onFinish: () => void;
}) {
  if (pending) return <PrimaryButton label="Saving…" disabled loading onClick={onFinish} />;
  return <PrimaryButton label="Finish" disabled={selected === null} onClick={onFinish} />;
}

function SaveError({ failed, error }: { failed: boolean; error: unknown }) {
  if (!failed) return null;
  return <p className="bad-text">{readError(error)}</p>;
}
