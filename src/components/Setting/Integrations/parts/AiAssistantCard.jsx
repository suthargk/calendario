import { useCallback, useEffect, useState } from "react";

import ExternalLinkIcon from "../../../../assets/icons/ExternalLinkIcon";
import SparkleIcon from "../../../../assets/icons/SparkleIcon";
import { useTranslation } from "../../../../i18n";
import { AI_SETTINGS_CHANGE_EVENT, getAiSettings, saveAiSettings } from "../../../../store/services/ai/aiSettings";
import { AI_PROVIDERS, getProvider } from "../../../../store/services/ai/providers";
import { CALENDARIO_AI_DAILY_LIMIT } from "../../../../store/services/ai/providers/calendario";
import { downloadNano, nanoStatus } from "../../../../store/services/ai/providers/nano";
import { fill } from "../../../CreateEvent/repeatLabels";
import useAccentClasses from "../../../common/useAccentClasses";

// Settings › Integrations › AI assistant: which AI Ask uses, and its key.
// Cloud providers take the user's own API key (kept in this browser only);
// Gemini Nano runs inside Chrome and needs a one-time download instead.

const maskKey = (key) => (key ? `${key.slice(0, 6)}…${key.slice(-4)}` : "");

// Shown while there's no key yet (or it's being changed): where to get one,
// in three steps, with a button to the provider's key page.
const KeyGuide = ({ provider }) => {
  const { t } = useTranslation();
  const accent = useAccentClasses();
  const steps = [fill(t("aiKeyStepOpen"), { where: provider.keyUrl }), t("aiKeyStepCreate"), t("aiKeyStepPaste")];
  return (
    <div className="flex flex-col gap-2 rounded-lg bg-gray-50 p-2.5 dark:bg-slate-900/60">
      <p className="text-[12px] font-semibold text-gray-800 dark:text-slate-100">{fill(t("aiKeyHowTitle"), { provider: provider.name })}</p>
      <ol className="flex flex-col gap-1">
        {steps.map((step, index) => (
          <li key={index} className="flex gap-2 text-[11.5px] leading-snug text-gray-600 dark:text-slate-300">
            <span
              className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-white text-[10px] font-semibold text-gray-500 ring-1 ring-gray-200 dark:bg-slate-800 dark:text-slate-400 dark:ring-slate-700"
              aria-hidden="true"
            >
              {index + 1}
            </span>
            <span className="min-w-0 flex-1">{step}</span>
          </li>
        ))}
      </ol>
      <a
        href={provider.keyPage}
        target="_blank"
        rel="noreferrer"
        className={`flex h-8 items-center justify-center gap-1 rounded-lg border border-gray-200 bg-white text-[12.5px] font-semibold dark:border-slate-600 dark:bg-slate-800 ${accent.text} ${accent.focus}`}
      >
        {fill(t("aiKeyOpenPage"), { maker: provider.maker })}
        <ExternalLinkIcon width={13} height={13} aria-hidden="true" />
      </a>
      <p className="text-[11px] leading-snug text-gray-500 dark:text-slate-400">
        {provider.freeTier ? t("aiKeyFreeTier") : fill(t("aiKeyBilling"), { maker: provider.maker })}
      </p>
    </div>
  );
};

const KeySettings = ({ provider, settings, onSave }) => {
  const { t } = useTranslation();
  const accent = useAccentClasses();
  const savedKey = settings.keys?.[provider.id] || "";
  const savedModel = settings.models?.[provider.id] || "";
  const [draft, setDraft] = useState("");
  const [model, setModel] = useState(savedModel);
  const [isEditing, setIsEditing] = useState(!savedKey);
  const [isVisible, setIsVisible] = useState(false);
  const [showModel, setShowModel] = useState(Boolean(savedModel));

  useEffect(() => {
    setDraft("");
    setModel(settings.models?.[provider.id] || "");
    setIsEditing(!settings.keys?.[provider.id]);
    setShowModel(Boolean(settings.models?.[provider.id]));
  }, [provider.id, settings]);

  const save = async () => {
    const patch = { models: { [provider.id]: model.trim() } };
    if (draft.trim()) patch.keys = { [provider.id]: draft.trim() };
    await onSave(patch);
    setDraft("");
    setIsEditing(false);
  };

  const inputId = `ai-key-${provider.id}`;
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center gap-2 text-[12px]">
        <span className="min-w-0 flex-1 truncate text-gray-600 dark:text-slate-300">
          {savedKey ? `${t("aiKeySaved")} · ${maskKey(savedKey)}` : t("aiKeyMissing")}
        </span>
        {savedKey && !isEditing && (
          <button type="button" onClick={() => setIsEditing(true)} className={`rounded-lg px-2 py-1 font-semibold ${accent.text} ${accent.focus}`}>
            {t("aiChangeKey")}
          </button>
        )}
      </div>

      {isEditing && <KeyGuide provider={provider} />}

      {isEditing && (
        <form
          className="flex flex-col gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            save();
          }}
        >
          <label htmlFor={inputId} className="text-[12px] font-medium text-gray-700 dark:text-slate-200">
            {fill(t("aiKeyLabelFor"), { maker: provider.maker })}
          </label>
          <div className="flex gap-1.5">
            <input
              id={inputId}
              type={isVisible ? "text" : "password"}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder={provider.keyPlaceholder}
              autoComplete="off"
              spellCheck={false}
              className="h-9 min-w-0 flex-1 rounded-lg border border-gray-200 bg-white px-2.5 text-[13px] text-gray-900 outline-none focus:border-blue-400 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-50"
            />
            <button
              type="button"
              onClick={() => setIsVisible((value) => !value)}
              className="h-9 rounded-lg border border-gray-200 px-2.5 text-[12px] text-gray-600 dark:border-slate-600 dark:text-slate-300"
            >
              {isVisible ? t("aiHideKey") : t("aiShowKey")}
            </button>
          </div>
          <p className="text-[11px] leading-snug text-gray-500 dark:text-slate-400">{t("aiKeyStoredLocal")}</p>
        </form>
      )}

      {showModel ? (
        <div className="flex flex-col gap-1">
          <label htmlFor={`ai-model-${provider.id}`} className="text-[12px] font-medium text-gray-700 dark:text-slate-200">
            {t("aiModelLabel")}
          </label>
          <input
            id={`ai-model-${provider.id}`}
            value={model}
            onChange={(e) => setModel(e.target.value)}
            placeholder={provider.defaultModel}
            spellCheck={false}
            className="h-9 rounded-lg border border-gray-200 bg-white px-2.5 font-mono text-[12px] text-gray-900 outline-none focus:border-blue-400 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-50"
          />
          <p className="text-[11px] leading-snug text-gray-500 dark:text-slate-400">{fill(t("aiModelHint"), { model: provider.defaultModel })}</p>
        </div>
      ) : (
        <button type="button" onClick={() => setShowModel(true)} className="self-start text-[11.5px] font-medium text-gray-500 underline-offset-2 hover:underline dark:text-slate-400">
          {fill(t("aiModelShow"), { model: provider.defaultModel })}
        </button>
      )}

      {(isEditing || model.trim() !== savedModel) && (
        <div className="flex gap-2">
          {savedKey && isEditing && (
            <button
              type="button"
              onClick={() => setIsEditing(false)}
              className="h-8 flex-1 rounded-lg border border-gray-200 text-[12.5px] font-medium text-gray-800 dark:border-slate-600 dark:text-slate-100"
            >
              {t("cancel")}
            </button>
          )}
          <button
            type="button"
            onClick={save}
            disabled={isEditing && !draft.trim() && !savedKey}
            className={`h-8 flex-1 rounded-lg text-[12.5px] font-semibold disabled:opacity-40 ${accent.solid} ${accent.focus}`}
          >
            {t("aiSaveKey")}
          </button>
        </div>
      )}

      {savedKey && !isEditing && (
        <button
          type="button"
          onClick={() => onSave({ keys: { [provider.id]: "" } })}
          className="self-start text-[12px] font-medium text-red-600 hover:underline dark:text-red-300"
        >
          {t("aiRemoveKey")}
        </button>
      )}
    </div>
  );
};

const NANO_STATUS_KEYS = {
  checking: "aiNanoChecking",
  unsupported: "aiNanoUnsupported",
  unavailable: "aiNanoUnsupported",
  downloadable: "aiNanoDownloadable",
  downloading: "aiNanoDownloading",
  available: "aiNanoReady",
};

const NanoSettings = () => {
  const { t, language } = useTranslation();
  const accent = useAccentClasses();
  const [status, setStatus] = useState("checking");
  const [progress, setProgress] = useState(null);
  const [failed, setFailed] = useState(false);

  const refresh = useCallback(() => nanoStatus(language).then(setStatus), [language]);
  useEffect(() => {
    refresh();
  }, [refresh]);

  // Chrome downloads the model on its own schedule (and keeps going after the
  // popup closes), so while it says "downloading" keep asking until it's done.
  useEffect(() => {
    if (status !== "downloading") return undefined;
    const timer = setInterval(refresh, 5000);
    return () => clearInterval(timer);
  }, [status, refresh]);

  // Must run inside the click: Chrome only starts the download on a gesture.
  const download = () => {
    setFailed(false);
    setStatus("downloading");
    setProgress(0);
    downloadNano(language, setProgress)
      .then(refresh)
      .catch((error) => {
        console.log("Gemini Nano download failed:", error);
        setFailed(true);
        refresh();
      })
      .finally(() => setProgress(null));
  };

  return (
    <div className="flex flex-col gap-2">
      <p className={`text-[12px] ${status === "available" ? "font-semibold text-emerald-700 dark:text-emerald-300" : "text-gray-600 dark:text-slate-300"}`}>
        {status === "downloading" && progress !== null
          ? fill(t("aiNanoDownloadingPercent"), { percent: Math.round(progress * 100) })
          : t(NANO_STATUS_KEYS[status] || "aiNanoUnsupported")}
      </p>
      {status === "downloading" && progress !== null && (
        <div className="h-1.5 overflow-hidden rounded-full bg-gray-100 dark:bg-slate-700">
          <div className={`h-full ${accent.fill}`} style={{ width: `${Math.round(progress * 100)}%` }} />
        </div>
      )}
      {/* Also offered while a download started earlier is pending with no
          progress shown here: clicking picks it up again (or restarts it). */}
      {(status === "downloadable" || failed || (status === "downloading" && progress === null)) && (
        <button type="button" onClick={download} className={`h-8 rounded-lg text-[12.5px] font-semibold ${accent.solid} ${accent.focus}`}>
          {t("aiNanoDownload")}
        </button>
      )}
      {failed && <p className="text-[11.5px] text-red-600 dark:text-red-300">{t("aiNanoDownloadFailed")}</p>}
      <p className="text-[11px] leading-snug text-gray-500 dark:text-slate-400">{t("aiNanoLanguages")}</p>
    </div>
  );
};

// Calendario AI: nothing to set up, just what it is and its daily allowance.
const HostedSettings = () => {
  const { t } = useTranslation();
  return (
    <p className="text-[12px] leading-snug text-gray-600 dark:text-slate-300">
      {fill(t("aiHostedNote"), { n: CALENDARIO_AI_DAILY_LIMIT })}
    </p>
  );
};

const AiAssistantCard = () => {
  const { t } = useTranslation();
  const accent = useAccentClasses();
  const [settings, setSettings] = useState(null);

  useEffect(() => {
    getAiSettings().then(setSettings);
    const onChange = (event) => setSettings(event.detail);
    window.addEventListener(AI_SETTINGS_CHANGE_EVENT, onChange);
    return () => window.removeEventListener(AI_SETTINGS_CHANGE_EVENT, onChange);
  }, []);

  if (!settings) return null;
  const selected = getProvider(settings.provider);
  const save = (patch) => saveAiSettings(patch).then(setSettings);

  return (
    <section>
      <h2 className="px-1 text-[11px] font-semibold uppercase tracking-wide text-gray-500 dark:text-slate-400">{t("aiAssistantTitle")}</h2>
      <p className="px-1 mt-0.5 mb-2 text-[11px] leading-snug text-gray-500 dark:text-slate-400">{t("aiAssistantDescriptionAny")}</p>
      <div className="overflow-hidden rounded-xl border border-gray-200 bg-white dark:border-slate-700/60 dark:bg-slate-800/50">
        <div role="radiogroup" aria-label={t("aiAssistantTitle")} className="divide-y divide-gray-100 dark:divide-slate-700/60">
          {AI_PROVIDERS.map((provider) => {
            const isSelected = provider.id === selected.id;
            const hasKey = provider.onDevice || provider.hosted || Boolean(settings.keys?.[provider.id]);
            return (
              <div key={provider.id}>
                <button
                  type="button"
                  role="radio"
                  aria-checked={isSelected}
                  onClick={() => save({ provider: provider.id })}
                  className={`flex w-full items-center gap-2.5 px-3 py-2.5 text-left transition ${isSelected ? accent.tint : "hover:bg-gray-50 dark:hover:bg-slate-800"} ${accent.focus}`}
                >
                  <span
                    className={`h-4 w-4 shrink-0 rounded-full border-[1.5px] ${isSelected ? `border-[5px] bg-white ${accent.borderStrong}` : "border-gray-300 dark:border-slate-500"}`}
                    aria-hidden="true"
                  />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-1.5 text-[13px] font-semibold text-gray-900 dark:text-slate-50">
                      {provider.id === "claude" && <SparkleIcon width={12} height={12} className="text-blue-500" aria-hidden="true" />}
                      {provider.name}
                    </span>
                    <span className="block truncate text-[11px] text-gray-500 dark:text-slate-400">
                      {provider.hosted
                        ? t("aiHostedShort")
                        : provider.onDevice
                          ? t("aiOnDeviceShort")
                          : `${provider.maker} · ${t("aiOwnKeyShort")}`}
                    </span>
                  </span>
                  {hasKey && !provider.onDevice && !provider.hosted && (
                    <span className="shrink-0 rounded-full bg-emerald-50 px-2 py-0.5 text-[10.5px] font-semibold text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300">
                      {t("aiKeySavedShort")}
                    </span>
                  )}
                </button>
                {isSelected && (
                  <div className="border-t border-gray-100 px-3 pb-3 pt-2.5 dark:border-slate-700/60">
                    {provider.hosted ? (
                      <HostedSettings />
                    ) : provider.onDevice ? (
                      <NanoSettings />
                    ) : (
                      <KeySettings provider={provider} settings={settings} onSave={save} />
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
        <p className="m-3 mt-0 rounded-lg bg-gray-50 px-2.5 py-2 text-[11px] leading-snug text-gray-600 dark:bg-slate-900/60 dark:text-slate-300">
          {selected.onDevice ? t("aiPrivacyNano") : fill(t("aiPrivacyCloud"), { provider: selected.privacyName || selected.name })}
        </p>
      </div>
    </section>
  );
};

export default AiAssistantCard;
