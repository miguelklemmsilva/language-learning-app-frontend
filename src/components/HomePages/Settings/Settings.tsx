import { ReactNode, useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { signOut as authSignOut } from "aws-amplify/auth";
import { readError } from "../../../api/client";
import { useRemoveLanguage, useSaveLanguage, useSetActiveLanguage, useUserData } from "../../../api/userService";
import { LoadingScreen } from "../../../routes/LoadingScreen";
import { PrimaryButton } from "../../ui/PrimaryButton";
import { ChoiceChip } from "../../ui/ChoiceChip";
import { Modal } from "../../ui/Modal";
import { LANGUAGES, languageInfo, CountryInfo } from "../../../constants/languages";
import { useUserStore } from "../../../stores/userStore";
import { Language, Proficiency, UserLanguage } from "../../../types/api";

const PROFICIENCY = [Proficiency.Beginner, Proficiency.Intermediate, Proficiency.Advanced];

export default function Settings() {
  const queryClient = useQueryClient();
  const clearUserData = useUserStore((state) => state.clearUserData);
  const { data, isLoading, isError, refetch } = useUserData();
  const saveLanguage = useSaveLanguage();
  const setActive = useSetActiveLanguage();
  const removeLanguage = useRemoveLanguage();
  const [drafts, setDrafts] = useState<UserLanguage[]>([]);
  const [adding, setAdding] = useState(false);
  const [pendingCountry, setPendingCountry] = useState<Language | null>(null);

  useEffect(() => {
    setDrafts((data?.userLanguages ?? []).map((item) => ({ ...item })));
  }, [data?.userLanguages]);

  if (isLoading) return <LoadingScreen />;

  if (isError || !data) {
    return (
      <div className="page">
        <div className="page-message">
          <h1 className="title">Could not load settings</h1>
          <PrimaryButton label="Try again" onClick={() => void refetch()} />
        </div>
      </div>
    );
  }

  const available = LANGUAGES.filter((item) => !drafts.some((draft) => draft.language === item.language));

  function updateDraft(language: Language, patch: Partial<UserLanguage>) {
    setDrafts((current) =>
      current.map((item) => {
        if (item.language === language) return { ...item, ...patch };
        return item;
      })
    );
  }

  function signOut() {
    const confirmed = window.confirm("Sign out? You can sign back in at any time.");
    if (!confirmed) return;
    clearUserData();
    queryClient.clear();
    void authSignOut();
  }

  function add(language: Language, country: string) {
    saveLanguage.mutate(
      {
        language,
        country,
        proficiency: Proficiency.Beginner,
        translation: true,
        listening: true,
        speaking: true,
      },
      {
        onSuccess: () => {
          setAdding(false);
          setPendingCountry(null);
        },
      }
    );
  }

  return (
    <div className="page">
      <div>
        <h1 className="title">Settings</h1>
        <AccountEmail email={data.user.email} />
      </div>
      {drafts.map((draft) => (
        <LanguageCard
          key={draft.language}
          draft={draft}
          saved={data.userLanguages?.find((item) => item.language === draft.language)}
          active={data.user.activeLanguage === draft.language}
          saving={saveLanguage.isPending}
          onUpdate={updateDraft}
          onActivate={() => setActive.mutate(draft.language)}
          onSave={() =>
            saveLanguage.mutate({
              language: draft.language,
              proficiency: draft.proficiency,
              country: draft.country,
              translation: draft.translation,
              listening: draft.listening,
              speaking: draft.speaking,
            })
          }
          onRemove={() => removeLanguage.mutate(draft.language)}
        />
      ))}
      <AddLanguageEntry available={available.length} onPress={() => setAdding(true)} />
      <MutationError failed={saveLanguage.isError} error={saveLanguage.error} />
      <MutationError failed={setActive.isError} error={setActive.error} />
      <MutationError failed={removeLanguage.isError} error={removeLanguage.error} />
      <button type="button" className="text-button danger" onClick={signOut} style={{ alignSelf: "center" }}>
        Sign out
      </button>
      <Modal
        open={adding}
        title={addLanguageTitle(pendingCountry)}
        onClose={() => {
          setAdding(false);
          setPendingCountry(null);
        }}
      >
        <div className="stack-tight">
          <LanguagePicker
            pendingCountry={pendingCountry}
            available={available}
            onAdd={add}
            onChooseLanguage={setPendingCountry}
          />
        </div>
        <SavingNote pending={saveLanguage.isPending} />
        <MutationError failed={saveLanguage.isError} error={saveLanguage.error} />
      </Modal>
    </div>
  );
}

function addLanguageTitle(pendingCountry: Language | null) {
  if (pendingCountry) return "Choose a country";
  return "Add a language";
}

function AccountEmail({ email }: { email?: string | null }) {
  if (!email) return null;
  return <p className="muted">{email}</p>;
}

function LanguageCard({
  draft,
  saved,
  active,
  saving,
  onUpdate,
  onActivate,
  onSave,
  onRemove,
}: {
  draft: UserLanguage;
  saved: UserLanguage | undefined;
  active: boolean;
  saving: boolean;
  onUpdate: (language: Language, patch: Partial<UserLanguage>) => void;
  onActivate: () => void;
  onSave: () => void;
  onRemove: () => void;
}) {
  const info = languageInfo(draft.language);
  const dirty = isDirty(saved, draft);
  return (
    <LanguageCardFrame active={active}>
      <LanguageCardBody
        draft={draft}
        infoFlag={info?.flag}
        infoLabel={info?.label}
        countries={info?.countries ?? []}
        active={active}
        dirty={dirty}
        saving={saving}
        onUpdate={onUpdate}
        onActivate={onActivate}
        onSave={onSave}
        onRemove={onRemove}
      />
    </LanguageCardFrame>
  );
}

function isDirty(saved: UserLanguage | undefined, draft: UserLanguage) {
  if (!saved) return true;
  if (saved.country !== draft.country) return true;
  if (saved.proficiency !== draft.proficiency) return true;
  if (saved.translation !== draft.translation) return true;
  if (saved.listening !== draft.listening) return true;
  if (saved.speaking !== draft.speaking) return true;
  return false;
}

function LanguageCardFrame({ active, children }: { active: boolean; children: ReactNode }) {
  if (active) return <section className="language-card active">{children}</section>;
  return <section className="language-card">{children}</section>;
}

function LanguageCardBody({
  draft,
  infoFlag,
  infoLabel,
  countries,
  active,
  dirty,
  saving,
  onUpdate,
  onActivate,
  onSave,
  onRemove,
}: {
  draft: UserLanguage;
  infoFlag?: string;
  infoLabel?: string;
  countries: CountryInfo[];
  active: boolean;
  dirty: boolean;
  saving: boolean;
  onUpdate: (language: Language, patch: Partial<UserLanguage>) => void;
  onActivate: () => void;
  onSave: () => void;
  onRemove: () => void;
}) {
  return (
    <>
      <div className="spread">
        <div className="row">
          <span className="flag-lg">{infoFlag}</span>
          <div>
            <h2 className="section-title" style={{ fontSize: 20 }}>
              {infoLabel}
            </h2>
            <LanguageState active={active} />
          </div>
        </div>
        <SetActive active={active} onPress={onActivate} />
      </div>
      <p className="kicker">Country</p>
      <div className="wrap">
        {countries.map((country) => (
          <ChoiceChip
            key={country.name}
            label={`${country.flag} ${country.name}`}
            selected={draft.country === country.name}
            onClick={() => onUpdate(draft.language, { country: country.name })}
          />
        ))}
      </div>
      <p className="kicker">Level</p>
      <div className="wrap">
        {PROFICIENCY.map((level) => (
          <ChoiceChip
            key={level}
            label={level}
            selected={draft.proficiency === level}
            onClick={() => onUpdate(draft.language, { proficiency: level })}
          />
        ))}
      </div>
      <Toggle label="Translation" value={draft.translation} onChange={(translation) => onUpdate(draft.language, { translation })} />
      <Toggle label="Listening" value={draft.listening} onChange={(listening) => onUpdate(draft.language, { listening })} />
      <Toggle label="Speaking" value={draft.speaking} onChange={(speaking) => onUpdate(draft.language, { speaking })} />
      <SaveDraft dirty={dirty} saving={saving} onPress={onSave} />
      <button
        type="button"
        className="text-button danger"
        onClick={() => {
          const confirmed = window.confirm(
            `Remove ${infoLabel}? Words for this language stay saved if you add it again.`
          );
          if (confirmed) onRemove();
        }}
      >
        Remove language
      </button>
    </>
  );
}

function LanguageState({ active }: { active: boolean }) {
  if (active) return <p className="muted">Active language</p>;
  return <p className="muted">Saved language</p>;
}

function SetActive({ active, onPress }: { active: boolean; onPress: () => void }) {
  if (active) return null;
  return (
    <button type="button" className="text-button" onClick={onPress}>
      Set active
    </button>
  );
}

function SaveDraft({ dirty, saving, onPress }: { dirty: boolean; saving: boolean; onPress: () => void }) {
  if (!dirty) return null;
  return <PrimaryButton label="Save" loading={saving} onClick={onPress} />;
}

function AddLanguageEntry({ available, onPress }: { available: number; onPress: () => void }) {
  if (available === 0) return null;
  return <PrimaryButton label="Add a language" tone="quiet" onClick={onPress} />;
}

function MutationError({ failed, error }: { failed: boolean; error: unknown }) {
  if (!failed) return null;
  return <p className="bad-text">{readError(error)}</p>;
}

function LanguagePicker({
  pendingCountry,
  available,
  onAdd,
  onChooseLanguage,
}: {
  pendingCountry: Language | null;
  available: typeof LANGUAGES;
  onAdd: (language: Language, country: string) => void;
  onChooseLanguage: (language: Language) => void;
}) {
  if (pendingCountry) return <CountryChoices language={pendingCountry} onAdd={onAdd} />;
  return <AvailableLanguages available={available} onAdd={onAdd} onChooseLanguage={onChooseLanguage} />;
}

function CountryChoices({ language, onAdd }: { language: Language; onAdd: (language: Language, country: string) => void }) {
  return (
    <>
      {(languageInfo(language)?.countries ?? []).map((country) => (
        <button key={country.name} type="button" className="language-row" onClick={() => onAdd(language, country.name)}>
          <span className="flag-lg">{country.flag}</span>
          {country.name}
        </button>
      ))}
    </>
  );
}

function AvailableLanguages({
  available,
  onAdd,
  onChooseLanguage,
}: {
  available: typeof LANGUAGES;
  onAdd: (language: Language, country: string) => void;
  onChooseLanguage: (language: Language) => void;
}) {
  return (
    <>
      {available.map((item) => (
        <button
          key={item.language}
          type="button"
          className="language-row"
          onClick={() => {
            const only = item.countries[0];
            if (item.countries.length === 1 && only) onAdd(item.language, only.name);
            else onChooseLanguage(item.language);
          }}
        >
          <span className="flag-lg">{item.flag}</span>
          {item.label}
        </button>
      ))}
    </>
  );
}

function SavingNote({ pending }: { pending: boolean }) {
  if (!pending) return null;
  return <p className="muted">Saving…</p>;
}

function Toggle({
  label,
  value,
  onChange,
}: {
  label: string;
  value: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <div className="toggle-row">
      <span>{label}</span>
      <button
        type="button"
        className="switch"
        role="switch"
        aria-checked={value}
        aria-label={label}
        onClick={() => onChange(!value)}
      >
        <i />
      </button>
    </div>
  );
}
