import { useState } from "react"
import { useNavigate, Link } from "react-router-dom"
import { useAuth } from "../auth/AuthContext"
import { useI18n } from "../i18n/I18nContext"
import { useIsMobile } from "../useMediaQuery"
import { T, input as inputStyle } from "../theme"

export default function Login() {
  const { login } = useAuth()
  const { t, lang, setLang } = useI18n()
  const navigate = useNavigate()
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [error, setError] = useState("")
  const [busy, setBusy] = useState(false)

  const submit = async (e) => {
    e.preventDefault()
    setError(""); setBusy(true)
    try { await login(email, password); navigate("/dashboard") }
    catch (err) { setError(err?.response?.data?.detail || t("error_generic")) }
    finally { setBusy(false) }
  }

  return (
    <AuthShell t={t} lang={lang} setLang={setLang}>
      <h1 style={styles.title}>{t("login_title")}</h1>
      <form onSubmit={submit} style={styles.form}>
        <Field label={t("email")} type="email" value={email} onChange={setEmail} />
        <Field label={t("password")} type="password" value={password} onChange={setPassword} />
        {error && <div style={styles.error}>{error}</div>}
        <button type="submit" disabled={busy} style={styles.button}>{busy ? t("loading") : t("login_btn")}</button>
      </form>
      <div style={styles.switch}>{t("no_account")} <Link to="/signup" style={styles.link}>{t("signup_link")}</Link></div>
    </AuthShell>
  )
}

const FEATURES = [
  ["💬", "Ask anything about your meds"],
  ["📅", "Smart, interaction-aware schedule"],
  ["⭐", "Earn points, streaks & badges"],
  ["🔔", "Never miss a dose"],
]

export function AuthShell({ children, t, lang, setLang }) {
  const isMobile = useIsMobile()
  return (
    <div style={styles.page}>
      <div style={{ ...styles.shell, maxWidth: isMobile ? 420 : 760 }} className="dm-fade-in">
        {/* brand panel — hidden on phones to save space */}
        {!isMobile && (
        <div style={styles.brandPanel}>
          <div>
            <div style={styles.brandRow}>
              <div style={styles.logo}>💊</div>
              <div style={{ fontSize: 22, fontWeight: 800 }}>DoseMate</div>
            </div>
            <div style={{ fontSize: 14, color: "rgba(255,255,255,.9)", marginTop: 8 }}>Your medication mate 💚</div>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            {FEATURES.map(([ic, txt]) => (
              <div key={txt} style={styles.feat}><span style={{ fontSize: 18 }}>{ic}</span> {txt}</div>
            ))}
          </div>
          <div style={{ fontSize: 11.5, color: "rgba(255,255,255,.7)" }}>Take your meds, live your life.</div>
        </div>
        )}

        {/* form panel */}
        <div style={styles.formPanel}>
          {children}
          <div style={styles.langRow}>
            <button onClick={() => setLang("en")} style={styles.langBtn(lang === "en")}>English</button>
            <button onClick={() => setLang("ar")} style={styles.langBtn(lang === "ar")}>العربية</button>
          </div>
        </div>
      </div>
    </div>
  )
}

export function Field({ label, type = "text", value, onChange }) {
  return (
    <label style={styles.fieldLabel}>
      {label}
      <input type={type} value={value} onChange={(e) => onChange(e.target.value)} required style={inputStyle} />
    </label>
  )
}

const styles = {
  page: { width: "100%", minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", background: T.bg, padding: 20 },
  shell: { display: "flex", width: "100%", maxWidth: 760, minHeight: 460, background: T.surface, borderRadius: 24, overflow: "hidden", boxShadow: T.shadowLg },
  brandPanel: { flex: "1 1 50%", background: T.gradient, color: "#fff", padding: "38px 32px", display: "flex", flexDirection: "column", justifyContent: "space-between", gap: 28 },
  brandRow: { display: "flex", alignItems: "center", gap: 12 },
  logo: { width: 46, height: 46, borderRadius: 14, background: "rgba(255,255,255,.2)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 24 },
  feat: { display: "flex", alignItems: "center", gap: 12, fontSize: 14, fontWeight: 500 },
  formPanel: { flex: "1 1 50%", padding: "40px 34px", display: "flex", flexDirection: "column", justifyContent: "center" },
  title: { fontSize: 22, fontWeight: 800, color: T.text, margin: "0 0 20px" },
  form: { display: "flex", flexDirection: "column", gap: 14 },
  fieldLabel: { display: "flex", flexDirection: "column", gap: 6, fontSize: 13, color: T.muted, fontWeight: 500 },
  button: { padding: "12px", borderRadius: 10, background: T.gradient, color: "#fff", border: "none", fontSize: 14.5, fontWeight: 700, cursor: "pointer", marginTop: 4, boxShadow: T.shadowGreen },
  error: { color: T.danger, fontSize: 13, background: "#fef2f2", padding: "9px 11px", borderRadius: 8 },
  switch: { marginTop: 20, fontSize: 13, color: T.muted, textAlign: "center" },
  link: { color: T.green, fontWeight: 700, textDecoration: "none" },
  langRow: { display: "flex", gap: 8, justifyContent: "center", marginTop: 22 },
  langBtn: (active) => ({ padding: "5px 12px", borderRadius: 999, border: `1px solid ${T.border}`, background: active ? "#f0fdf4" : "#fff", color: active ? T.green : T.faint, fontSize: 12, cursor: "pointer", fontWeight: active ? 600 : 400 }),
}

export { styles as authStyles }
