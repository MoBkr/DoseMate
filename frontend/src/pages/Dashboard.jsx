import { useEffect, useState } from "react"
import { useNavigate } from "react-router-dom"
import { Award, Flame, Clock, CalendarClock, CheckSquare, Pill, MessageSquare } from "lucide-react"
import { getGamification, getToday, getHistory } from "../api"
import { useAuth } from "../auth/AuthContext"
import { useI18n } from "../i18n/I18nContext"
import { T, card, ProgressBar, pageWrap } from "../theme"

export default function Dashboard() {
  const { user } = useAuth()
  const { t } = useI18n()
  const navigate = useNavigate()
  const [stats, setStats] = useState(null)
  const [nextDose, setNextDose] = useState(null)
  const [history, setHistory] = useState([])

  useEffect(() => {
    getGamification().then(setStats).catch(() => {})
    getToday().then((doses) => setNextDose(doses.find((d) => d.status === "pending") || null)).catch(() => {})
    getHistory().then(setHistory).catch(() => {})
  }, [])

  const nextBadge = stats?.all_badges?.find((b) => !b.earned)

  return (
    <div style={pageWrap()} className="dm-fade-in">
      {/* hero */}
      <div style={hero}>
        <div style={{ position: "relative", zIndex: 1 }}>
          <div style={{ fontSize: 13, color: "rgba(255,255,255,.85)" }}>{t("welcome")} 👋</div>
          <div style={{ fontSize: 26, fontWeight: 800, marginTop: 2 }}>{user?.name || "there"}</div>
          <div style={{ fontSize: 13.5, color: "rgba(255,255,255,.9)", marginTop: 8, maxWidth: 440, lineHeight: 1.55 }}>
            {t("schedule_intro")}
          </div>
        </div>
        <div style={heroGlow} />
      </div>

      {/* stats */}
      <div style={statGrid}>
        <Stat icon={<Award size={20} />} tint="#16a34a" bg="#f0fdf4" value={stats?.points ?? "—"} label={t("your_points")} />
        <Stat icon={<Flame size={20} />} tint="#ea580c" bg="#fff7ed" value={stats?.streak ?? "—"} label={t("day_streak")} />
        <Stat icon={<CheckSquare size={20} />} tint="#3b82f6" bg="#eff6ff" value={stats?.doses_taken ?? "—"} label={t("doses_unit")} />
        <Stat icon={<Clock size={20} />} tint="#0d9488" bg="#f0fdfa"
          value={nextDose ? nextDose.time : "—"} label={nextDose ? nextDose.drug_name : t("no_upcoming")} small />
      </div>

      {/* weekly adherence chart */}
      {history.length > 0 && (
        <div style={{ ...card, padding: 20, marginTop: 16 }}>
          <div style={blockHead}><span>{t("weekly_title")}</span></div>
          <div style={{ display: "flex", alignItems: "flex-end", gap: 10, marginTop: 18, height: 110 }}>
            {history.map((d) => (
              <div key={d.date} style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", gap: 6 }}>
                <div style={{ fontSize: 10.5, color: T.faint, fontWeight: 600 }}>{d.total ? `${d.taken}/${d.total}` : "—"}</div>
                <div style={{ width: "100%", maxWidth: 38, height: 70, background: "#eef2f6", borderRadius: 8, display: "flex", alignItems: "flex-end", overflow: "hidden" }}>
                  <div style={{ width: "100%", height: `${d.total ? Math.max(d.pct, 6) : 0}%`, background: d.pct >= 100 ? T.gradient : (d.pct > 0 ? T.green : "transparent"), borderRadius: 8, transition: "height .5s ease" }} />
                </div>
                <div style={{ fontSize: 11, color: T.muted, fontWeight: 600 }}>{d.label}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* two columns: badges + quick actions (stack on small screens) */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: 16, marginTop: 16 }}>
        {/* badges preview */}
        <div style={{ ...card, padding: 20 }}>
          <div style={blockHead}>
            <span>{t("badges")}</span>
            <button onClick={() => navigate("/profile")} style={linkBtn}>{t("badges_progress_title")} →</button>
          </div>
          {stats?.badges?.length ? (
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 12 }}>
              {stats.badges.map((b) => (
                <span key={b.code} style={badgePill} title={b.description}>{b.emoji} {b.label}</span>
              ))}
            </div>
          ) : (
            <p style={{ color: T.faint, fontSize: 13.5, marginTop: 10 }}>{t("no_badges")}</p>
          )}

          {nextBadge && (
            <div style={{ marginTop: 18 }}>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12.5, color: T.muted, marginBottom: 7 }}>
                <span style={{ opacity: .85 }}>{nextBadge.emoji} {nextBadge.label}</span>
                <span style={{ fontWeight: 600 }}>{nextBadge.current}/{nextBadge.threshold}</span>
              </div>
              <ProgressBar pct={nextBadge.pct} />
              <div style={{ fontSize: 11.5, color: T.faint, marginTop: 6 }}>
                {nextBadge.remaining} {t("to_go")} · {nextBadge.description}
              </div>
            </div>
          )}
        </div>

        {/* quick actions */}
        <div style={{ ...card, padding: 20 }}>
          <div style={blockHead}><span>{t("quick_schedule")}</span></div>
          <div style={{ display: "flex", flexDirection: "column", gap: 10, marginTop: 12 }}>
            <Action icon={<CalendarClock size={17} />} label={t("quick_schedule")} onClick={() => navigate("/schedule")} primary />
            <Action icon={<CheckSquare size={17} />} label={t("quick_today")} onClick={() => navigate("/today")} />
            <Action icon={<MessageSquare size={17} />} label={t("nav_chat")} onClick={() => navigate("/chat")} />
            <Action icon={<Trophy />} label={t("nav_leaderboard")} onClick={() => navigate("/leaderboard")} />
          </div>
        </div>
      </div>

      {/* subtle disclaimer */}
      <div style={disclaimer}>
        <Pill size={13} style={{ flexShrink: 0 }} /> {t("disclaimer")}
      </div>
    </div>
  )
}

function Trophy() { return <span style={{ fontSize: 16 }}>🏆</span> }

function Stat({ icon, tint, bg, value, label, small }) {
  return (
    <div style={{ ...card, padding: 18 }}>
      <div style={{ width: 38, height: 38, borderRadius: 11, background: bg, color: tint, display: "flex", alignItems: "center", justifyContent: "center" }}>{icon}</div>
      <div style={{ fontSize: small ? 18 : 26, fontWeight: 800, color: T.text, marginTop: 12 }}>{value}</div>
      <div style={{ fontSize: 12, color: T.faint, marginTop: 3, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{label}</div>
    </div>
  )
}

function Action({ icon, label, onClick, primary }) {
  return (
    <button onClick={onClick} style={{
      display: "flex", alignItems: "center", gap: 10, padding: "12px 14px", borderRadius: 12,
      border: primary ? "none" : `1px solid ${T.border}`, background: primary ? T.gradient : T.surface,
      color: primary ? "#fff" : T.text, fontSize: 13.5, fontWeight: 600, cursor: "pointer",
      boxShadow: primary ? T.shadowGreen : "none", textAlign: "start",
    }}>
      {icon} {label}
    </button>
  )
}

const hero = { position: "relative", overflow: "hidden", background: T.gradient, color: "#fff", borderRadius: 20, padding: "26px 28px", boxShadow: T.shadowMd }
const heroGlow = { position: "absolute", insetInlineEnd: -40, top: -40, width: 180, height: 180, borderRadius: "50%", background: "rgba(255,255,255,.12)" }
const statGrid = { display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: 14, marginTop: 16 }
const blockHead = { display: "flex", alignItems: "center", justifyContent: "space-between", fontSize: 15, fontWeight: 700, color: T.text }
const linkBtn = { background: "transparent", border: "none", color: T.green, fontSize: 12, fontWeight: 600, cursor: "pointer" }
const badgePill = { background: "#f0fdf4", color: T.green, border: "1px solid #bbf7d0", borderRadius: 999, padding: "7px 13px", fontSize: 12.5, fontWeight: 600 }
const disclaimer = { display: "flex", alignItems: "center", gap: 7, justifyContent: "center", marginTop: 22, fontSize: 11.5, color: T.faint }
