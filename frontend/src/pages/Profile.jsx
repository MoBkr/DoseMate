import { useEffect, useState } from "react"
import { Bell, Globe, Send, Award } from "lucide-react"
import { setLanguage as apiSetLanguage, getPushStatus, sendTestReminder, getGamification } from "../api"
import { enableReminders, pushSupported } from "../push"
import { useI18n } from "../i18n/I18nContext"
import { useAuth } from "../auth/AuthContext"
import { T, card, ProgressBar, pageWrap } from "../theme"

export default function Profile() {
  const { t, lang, setLang } = useI18n()
  const { refreshUser } = useAuth()
  const [remindersOn, setRemindersOn] = useState(false)
  const [pushMsg, setPushMsg] = useState("")
  const [badges, setBadges] = useState([])

  useEffect(() => {
    getPushStatus().then((s) => { if (s.subscriptions > 0) setRemindersOn(true) }).catch(() => {})
    getGamification().then((g) => setBadges(g.all_badges || [])).catch(() => {})
  }, [])

  const testReminder = async () => {
    setPushMsg("")
    try {
      // one-click: enable (ask permission + subscribe) if not done yet, then send
      if (!remindersOn) {
        await enableReminders()
        setRemindersOn(true)
      }
      const r = await sendTestReminder()
      setPushMsg(r.sent ? t("test_reminder_sent") : (r.message || t("test_reminder_sent")))
    } catch (err) {
      setPushMsg(err.message || t("error_generic"))
    }
  }
  const enable = async () => {
    setPushMsg("")
    try { await enableReminders(); setRemindersOn(true); setPushMsg(t("reminders_enabled")) }
    catch (err) { setPushMsg(err.message || t("error_generic")) }
  }
  const changeLang = async (next) => {
    setLang(next)
    try { await apiSetLanguage(next); refreshUser() } catch { /* local */ }
  }

  return (
    <div style={pageWrap(720)} className="dm-fade-in">
      <h1 style={{ fontSize: 24, fontWeight: 800, color: T.text, margin: "0 0 22px" }}>{t("profile_title")}</h1>

      {/* Badges & progress */}
      <section style={{ ...card, padding: 22, marginBottom: 18 }}>
        <div style={cardHead}><Award size={18} color={T.green} /> {t("badges_progress_title")}</div>
        <p style={hint}>{t("badges_progress_intro")}</p>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: 14, marginTop: 14 }}>
          {badges.map((b) => (
            <div key={b.code} style={{ ...badgeCard, opacity: b.earned ? 1 : 0.92, borderColor: b.earned ? "#bbf7d0" : T.border }}>
              <div style={{ ...badgeEmoji, filter: b.earned ? "none" : "grayscale(1)", opacity: b.earned ? 1 : 0.5 }}>{b.emoji}</div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
                  <strong style={{ fontSize: 13.5, color: T.text }}>{b.label}</strong>
                  {b.earned
                    ? <span style={earnedTag}>{t("earned_label")} ✓</span>
                    : <span style={{ fontSize: 11.5, color: T.faint, fontWeight: 600 }}>{b.current}/{b.threshold}</span>}
                </div>
                <div style={{ fontSize: 11.5, color: T.muted, margin: "3px 0 7px" }}>{b.description}</div>
                <ProgressBar pct={b.pct} color={b.earned ? T.green : T.amber} height={6} />
                {!b.earned && <div style={{ fontSize: 11, color: T.faint, marginTop: 5 }}>{b.remaining} {t("to_go")}</div>}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Reminders */}
      <section style={{ ...card, padding: 22, marginBottom: 18 }}>
        <div style={cardHead}><Bell size={18} color={T.green} /> {t("reminders_section")}</div>
        <p style={hint}>{t("reminders_intro")}</p>
        <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap", marginTop: 4 }}>
          {remindersOn
            ? <span style={{ color: T.green, fontSize: 14, fontWeight: 600 }}>{t("reminders_enabled")}</span>
            : <button onClick={enable} disabled={!pushSupported()} style={primaryBtn}>{t("enable_reminders")}</button>}
          <button onClick={testReminder} style={ghostBtn}><Send size={14} /> {t("test_reminder")}</button>
        </div>
        {pushMsg && <div style={infoBox}>{pushMsg}</div>}
      </section>

      {/* Language */}
      <section style={{ ...card, padding: 22 }}>
        <div style={cardHead}><Globe size={18} color={T.green} /> {t("language_section")}</div>
        <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
          <button onClick={() => changeLang("en")} style={langBtn(lang === "en")}>{t("language_en")}</button>
          <button onClick={() => changeLang("ar")} style={langBtn(lang === "ar")}>{t("language_ar")}</button>
        </div>
      </section>
    </div>
  )
}

const cardHead = { display: "flex", alignItems: "center", gap: 8, fontSize: 15.5, fontWeight: 700, color: T.text, marginBottom: 6 }
const hint = { color: T.muted, fontSize: 13, marginTop: 0 }
const primaryBtn = { padding: "10px 18px", borderRadius: 10, background: T.gradient, color: "#fff", border: "none", fontSize: 14, fontWeight: 600, cursor: "pointer", boxShadow: T.shadowGreen }
const ghostBtn = { display: "flex", alignItems: "center", gap: 6, padding: "10px 16px", borderRadius: 10, background: "#fff", color: T.green, border: "1px solid #bbf7d0", fontSize: 13, fontWeight: 600, cursor: "pointer" }
const infoBox = { color: "#475569", fontSize: 12.5, background: T.surfaceAlt, padding: "9px 12px", borderRadius: 8, lineHeight: 1.5 }
const langBtn = (active) => ({ padding: "8px 18px", borderRadius: 999, border: `1px solid ${T.border}`, background: active ? "#f0fdf4" : "#fff", color: active ? T.green : T.muted, fontSize: 13, fontWeight: 600, cursor: "pointer" })
const badgeCard = { display: "flex", gap: 12, background: T.surfaceAlt, border: `1px solid ${T.border}`, borderRadius: 14, padding: 14 }
const badgeEmoji = { fontSize: 30, flexShrink: 0, width: 44, height: 44, display: "flex", alignItems: "center", justifyContent: "center" }
const earnedTag = { fontSize: 10.5, fontWeight: 700, color: T.green, background: "#f0fdf4", border: "1px solid #bbf7d0", borderRadius: 999, padding: "2px 8px" }
