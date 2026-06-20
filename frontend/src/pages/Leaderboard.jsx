import { useEffect, useState } from "react"
import { Trophy } from "lucide-react"
import { getLeaderboard } from "../api"
import { useI18n } from "../i18n/I18nContext"
import { T, card, pageWrap } from "../theme"

export default function Leaderboard() {
  const { t } = useI18n()
  const [period, setPeriod] = useState("all")
  const [rows, setRows] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    setLoading(true)
    getLeaderboard(period).then(setRows).catch(() => {}).finally(() => setLoading(false))
  }, [period])

  const periods = [
    { key: "all", label: t("period_all") },
    { key: "week", label: t("period_week") },
    { key: "month", label: t("period_month") },
  ]
  const medal = (r) => (r === 1 ? "🥇" : r === 2 ? "🥈" : r === 3 ? "🥉" : r)

  return (
    <div style={pageWrap(720)} className="dm-fade-in">
      <h1 style={{ fontSize: 24, fontWeight: 800, color: T.text, margin: 0, display: "flex", alignItems: "center", gap: 10 }}>
        <Trophy size={22} color={T.amber} /> {t("leaderboard_title")}
      </h1>

      <div style={{ display: "flex", gap: 8, margin: "18px 0" }}>
        {periods.map((p) => (
          <button key={p.key} onClick={() => setPeriod(p.key)} style={tab(period === p.key)}>{p.label}</button>
        ))}
      </div>

      {loading ? (
        <p style={{ color: T.faint }}>{t("loading")}</p>
      ) : (
        <div style={{ ...card, overflow: "hidden" }}>
          {rows.length === 0 && <div style={{ padding: 22, color: T.faint, fontSize: 14 }}>—</div>}
          {rows.map((r, i) => (
            <div key={r.user_id} style={{
              display: "flex", alignItems: "center", gap: 14, padding: "15px 18px",
              borderBottom: i < rows.length - 1 ? `1px solid ${T.surfaceAlt}` : "none",
              background: r.is_me ? "#f0fdf4" : "#fff",
            }}>
              <div style={{ width: 30, textAlign: "center", fontSize: r.rank <= 3 ? 20 : 14, fontWeight: 700, color: T.muted }}>{medal(r.rank)}</div>
              <div style={avatar(r.rank)}>{(r.name || "U").charAt(0).toUpperCase()}</div>
              <div style={{ flex: 1, fontSize: 14, fontWeight: r.is_me ? 700 : 500, color: T.text }}>
                {r.name} {r.is_me && <span style={{ color: T.green, fontSize: 12 }}>({t("you")})</span>}
              </div>
              <div style={{ fontSize: 15, fontWeight: 800, color: T.green }}>{r.points}<span style={{ fontSize: 11, color: T.faint, fontWeight: 500 }}> pts</span></div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

const tab = (active) => ({ padding: "8px 18px", borderRadius: 999, border: `1px solid ${active ? "transparent" : T.border}`, background: active ? T.gradient : "#fff", color: active ? "#fff" : T.muted, fontSize: 13, fontWeight: 600, cursor: "pointer", boxShadow: active ? T.shadowGreen : "none" })
const avatar = (rank) => ({ width: 34, height: 34, borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 14, fontWeight: 700, color: "#fff", flexShrink: 0, background: rank === 1 ? "linear-gradient(135deg,#f59e0b,#f97316)" : rank <= 3 ? T.gradient : "#cbd5e1" })
