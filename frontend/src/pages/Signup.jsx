import { useState } from "react"
import { useNavigate, Link } from "react-router-dom"
import { useAuth } from "../auth/AuthContext"
import { useI18n } from "../i18n/I18nContext"
import { AuthShell, Field, authStyles as styles } from "./Login"

export default function Signup() {
  const { signup } = useAuth()
  const { t, lang, setLang } = useI18n()
  const navigate = useNavigate()
  const [name, setName] = useState("")
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [error, setError] = useState("")
  const [busy, setBusy] = useState(false)

  const submit = async (e) => {
    e.preventDefault()
    setError("")
    setBusy(true)
    try {
      await signup(name, email, password, lang)
      navigate("/dashboard")
    } catch (err) {
      setError(err?.response?.data?.detail || t("error_generic"))
    } finally {
      setBusy(false)
    }
  }

  return (
    <AuthShell t={t} lang={lang} setLang={setLang}>
      <h1 style={styles.title}>{t("signup_title")}</h1>
      <form onSubmit={submit} style={styles.form}>
        <Field label={t("name")} value={name} onChange={setName} />
        <Field label={t("email")} type="email" value={email} onChange={setEmail} />
        <Field label={t("password")} type="password" value={password} onChange={setPassword} />
        {error && <div style={styles.error}>{error}</div>}
        <button type="submit" disabled={busy} style={styles.button}>
          {busy ? t("loading") : t("signup_btn")}
        </button>
      </form>
      <div style={styles.switch}>
        {t("have_account")} <Link to="/login" style={styles.link}>{t("login_link")}</Link>
      </div>
    </AuthShell>
  )
}
