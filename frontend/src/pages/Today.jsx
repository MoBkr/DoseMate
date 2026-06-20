import { useEffect, useState } from "react"
import { Pill, Check, Clock, SkipForward, AlertCircle } from "lucide-react"
import { getToday, respondDose } from "../api"
import { useI18n } from "../i18n/I18nContext"
import { T, card, pageWrap } from "../theme"
import Celebration from "../components/Celebration"

export default function Today() {
  const { t } = useI18n()
  const [doses, setDoses] = useState([])
  const [loading, setLoading] = useState(true)
  const [toast, setToast] = useState(null)
  const [burst, setBurst] = useState(null)
  const [celebrate, setCelebrate] = useState(null)
  const [busyId, setBusyId] = useState(null)

  const load = async () => {
    setLoading(true)
    try { setDoses(await getToday()) } catch { /* ignore */ } finally { setLoading(false) }
  }

  useEffect(() => {
    load()
    const onChange = () => load()
    window.addEventListener("doses-changed", onChange)
    return () => window.removeEventListener("doses-changed", onChange)
  }, [])

  const isOverdue = (d) => {
    if (d.status !== "pending") return false
    const [h, m] = d.time.split(":").map(Number)
    const due = new Date(); due.setHours(h, m, 0, 0)
    return due.getTime() < Date.now()
  }

  const respond = async (dose, action) => {
    setBusyId(dose.id)
    try {
      const res = await respondDose(dose.id, action)
      if (action === "taken") {
        setBurst({ pts: res.points_added || 0, id: dose.id })
        setTimeout(() => setBurst(null), 1800)
        if (res.new_badges && res.new_badges.length) {
          setTimeout(() => setCelebrate(res.new_badges), 700)
        }
      } else if (action === "skip" && res.missed_dose_guidance) {
        setToast({ type: "info", text: `${t("skip_guidance")}: ${res.missed_dose_guidance}` })
        setTimeout(() => setToast(null), 7000)
      } else if (action === "snooze") {
        setToast({ type: "info", text: `${t("status_snoozed")} → ${res.new_time}` })
        setTimeout(() => setToast(null), 5000)
      }
      await load()
    } catch {
      setToast({ type: "error", text: t("error_generic") })
      setTimeout(() => setToast(null), 5000)
    } finally {
      setBusyId(null)
    }
  }

  const statusLabel = (s) => ({
    pending: t("status_pending"), taken: t("status_taken"), missed: t("status_missed"),
    skipped: t("status_skipped"), snoozed: t("status_snoozed"),
  }[s] || s)

  const pending = doses.filter((d) => d.status === "pending").length
  const taken = doses.filter((d) => d.status === "taken").length

  return (
    <div style={pageWrap(760)} className="dm-fade-in">
      <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", flexWrap: "wrap", gap: 8 }}>
        <h1 style={title}>{t("today_title")}</h1>
        {doses.length > 0 && (
          <div style={{ fontSize: 13, color: T.muted }}>
            ✅ {taken} · ⏳ {pending}
          </div>
        )}
      </div>

      {loading ? (
        <p style={{ color: T.faint, marginTop: 16 }}>{t("loading")}</p>
      ) : doses.length === 0 ? (
        <div style={emptyCard}>💊 {t("today_empty")}</div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 12, marginTop: 18 }}>
          {doses.map((d) => {
            const overdue = isOverdue(d)
            return (
              <div key={d.id} style={{
                ...card, position: "relative", padding: 16,
                borderInlineStart: `4px solid ${statusColor(overdue ? "overdue" : d.status)}`,
                display: "flex", alignItems: "center", gap: 14,
                opacity: d.status === "skipped" ? 0.7 : 1,
              }}>
                {burst && burst.id === d.id && <div style={burstStyle}>+{burst.pts} {t("points_plus")} 🎉</div>}
                <div style={{ ...timeBox, background: overdue ? T.orange : T.forest }}>{d.time}</div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <Pill size={15} color={T.green} />
                    <strong style={{ fontSize: 15, color: T.text }}>{d.drug_name}</strong>
                  </div>
                  <div style={{ fontSize: 12, color: statusColor(overdue ? "overdue" : d.status), marginTop: 4, fontWeight: 600, display: "flex", alignItems: "center", gap: 4 }}>
                    {overdue && <AlertCircle size={12} />} {overdue ? t("overdue") : statusLabel(d.status)}
                  </div>
                  {overdue && <div style={{ fontSize: 11.5, color: "#9a3412", marginTop: 6, lineHeight: 1.5 }}>💡 {t("late_suggestion")}</div>}
                </div>
                {d.status === "pending" && (
                  <div style={{ display: "flex", gap: 8, flexShrink: 0 }}>
                    <button disabled={busyId === d.id} onClick={() => respond(d, "taken")} style={actBtn("primary")}><Check size={15} /> {t("taken")}</button>
                    <button disabled={busyId === d.id} onClick={() => respond(d, "snooze")} style={actBtn("ghost")} title={t("snooze")}><Clock size={15} /></button>
                    <button disabled={busyId === d.id} onClick={() => respond(d, "skip")} style={actBtn("ghost")} title={t("skip")}><SkipForward size={15} /></button>
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}

      {toast && <div style={{ ...toastBox, background: toast.type === "error" ? T.danger : T.text }}>{toast.text}</div>}
      {celebrate && <Celebration badges={celebrate} onClose={() => setCelebrate(null)} />}
    </div>
  )
}

const title = { fontSize: 24, fontWeight: 800, color: T.text, margin: 0 }
const emptyCard = { ...card, marginTop: 18, padding: 30, color: T.faint, fontSize: 14, textAlign: "center", border: `1px dashed ${T.border}`, boxShadow: "none" }
const timeBox = { color: "#fff", fontSize: 13, fontWeight: 700, padding: "8px 12px", borderRadius: 10, whiteSpace: "nowrap" }
const actBtn = (kind) => ({
  display: "flex", alignItems: "center", gap: 5, padding: "9px 13px", borderRadius: 10,
  background: kind === "primary" ? T.gradient : T.surface,
  color: kind === "primary" ? "#fff" : T.muted,
  border: kind === "primary" ? "none" : `1px solid ${T.border}`,
  fontSize: 13, fontWeight: 600, cursor: "pointer",
  boxShadow: kind === "primary" ? T.shadowGreen : "none",
})
const burstStyle = { position: "absolute", insetInlineStart: "50%", top: 6, transform: "translateX(-50%)", background: T.green, color: "#fff", padding: "6px 14px", borderRadius: 999, fontSize: 14, fontWeight: 700, whiteSpace: "nowrap", zIndex: 5, animation: "floatUp 1.8s ease-out forwards", pointerEvents: "none", boxShadow: T.shadowGreen }
const toastBox = { position: "fixed", bottom: 24, insetInlineStart: "50%", transform: "translateX(-50%)", color: "#fff", padding: "12px 20px", borderRadius: 12, fontSize: 13, maxWidth: 460, boxShadow: T.shadowLg, zIndex: 1500 }
function statusColor(s) { return { taken: "#16a34a", missed: "#dc2626", skipped: "#d97706", snoozed: "#3b82f6", pending: "#94a3b8", overdue: "#ea580c" }[s] || "#94a3b8" }
