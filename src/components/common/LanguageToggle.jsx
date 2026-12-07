import { useLanguage } from "../../i18n/useLanguage";

export default function LanguageToggle({ style }) {
  const { language, setLanguage } = useLanguage();
  const nextLanguage = language === "hi" ? "en" : "hi";

  return (
    <button
      type="button"
      onClick={() => setLanguage(nextLanguage)}
      aria-label={
        language === "hi" ? "Switch to English" : "हिंदी में बदलें"
      }
      style={{
        border: "1px solid #d1d5db",
        background: "#fff",
        color: "#111827",
        borderRadius: "999px",
        padding: "7px 12px",
        fontWeight: 700,
        fontSize: "13px",
        cursor: "pointer",
        ...style,
      }}
    >
      {language === "hi" ? "EN" : "हिं"}
    </button>
  );
}
