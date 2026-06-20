import { useEffect, useState } from "react"
import { Plus, Trash2, Pill, AlertTriangle, Download, Search } from "lucide-react"
import {
  getCatalog, getMyMeds, addMyMed, deleteMyMed,
  generateSchedule, getSchedule, SCHEDULE_ICS_URL,
} from "../api"
import { useI18n } from "../i18n/I18nContext"
import { T, card, input as inputStyle, pageWrap } from "../theme"

export default function ScheduleBuilder() {
  const { t } = useI18n()
  const [catalog, setCatalog] = useState([])
  const [meds, setMeds] = useState([])
  const [search, setSearch] = useState("")
  const [timeline, setTimeline] = useState([])
  const [warnings, setWarnings] = useState([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const [stale, setStale] = useState(false)

  useEffect(() => {
    getCatalog().then(setCatalog).catch(() => {})
    getMyMeds().then(setMeds).catch(() => {})
    getSchedule().then((s) => { setTimeline(s.timeline || []); setWarnings(s.warnings || []) }).catch(() => {})
  }, [])

  const filtered = catalog.filter((d) => {
    const q = search.toLowerCase()
    const taken = meds.some((m) => m.drug_name === d.drug_name)
    return !taken && (!q || d.drug_name.toLowerCase().includes(q) || (d.generic_name || "").toLowerCase().includes(q))
  })

  const add = async (drugName) => {
    setError("")
    try {
      await addMyMed(drugName); setMeds(await getMyMeds()); setSearch("")
      if (timeline.length) setStale(true)
    } catch (e) { setError(e?.response?.data?.detail || t("error_generic")) }
  }

  const remove = async (id) => {
    setError("")
    try {
      await deleteMyMed(id)
      const updated = await getMyMeds(); setMeds(updated)
      if (timeline.length) setStale(true)
      if (updated.length === 0) { setTimeline([]); setWarnings([]); setStale(false) }
    } catch (e) { setError(e?.response?.data?.detail || t("error_generic")) }
  }

  const generate = async () => {
    setBusy(true); setError("")
    try {
      const res = await generateSchedule()
      setTimeline(res.timeline || []); setWarnings(res.warnings || []); setStale(false)
    } catch (e) { setError(e?.response?.data?.detail || t("error_generic")) }
    finally { setBusy(false) }
  }

  return (
    <div style={pageWrap()} className="dm-fade-in">
      <h1 style={h1}>{t("schedule_title")}</h1>
      <p style={{ color: T.muted, marginTop: 4, fontSize: 14, maxWidth: 560, lineHeight: 1.55 }}>{t("schedule_intro")}</p>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))", gap: 16, marginTop: 22, alignItems: "start" }}>
        {/* left: add + my meds */}
        <div style={{ ...card, padding: 20 }}>
          <div style={sectionTitle}>{t("add_medicine")}</div>
          <div style={{ position: "relative", marginTop: 10 }}>
            <Search size={15} color={T.faint} style={{ position: "absolute", insetInlineStart: 12, top: 13 }} />
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder={t("search_medicine")}
              style={{ ...inputStyle, paddingInlineStart: 36 }} />
          </div>
          {search && (
            <div style={dropdown}>
              {filtered.length === 0 && <div style={{ padding: 10, color: T.faint, fontSize: 13 }}>—</div>}
              {filtered.slice(0, 8).map((d) => (
                <div key={d.drug_name} onClick={() => add(d.drug_name)} style={dropItem}
                  onMouseEnter={(e) => (e.currentTarget.style.background = T.surfaceAlt)}
                  onMouseLeave={(e) => (e.currentTarget.style.background = "#fff")}>
                  <span style={{ display: "flex", alignItems: "center", gap: 7 }}><Pill size={13} color={T.green} />{d.drug_name}</span>
                  <Plus size={15} color={T.green} />
                </div>
              ))}
            </div>
          )}
          {error && <div style={errorBox}>{error}</div>}

          <div style={{ ...sectionTitle, marginTop: 20 }}>
            {t("my_medicines")} {meds.length > 0 && <span style={{ color: T.faint, fontWeight: 400 }}>({meds.length})</span>}
          </div>
          {meds.length === 0 ? (
            <p style={{ color: T.faint, fontSize: 13.5, marginTop: 8 }}>{t("no_meds")}</p>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: 8, marginTop: 10 }}>
              {meds.map((m) => (
                <div key={m.id} style={medRow}>
                  <span style={{ display: "flex", alignItems: "center", gap: 10, fontSize: 14, fontWeight: 600, color: T.text }}>
                    <Pill size={16} color={T.green} /> {m.drug_name}
                  </span>
                  <button onClick={() => remove(m.id)} style={removeBtn} title={t("remove")}><Trash2 size={14} /> {t("remove")}</button>
                </div>
              ))}
            </div>
          )}

          <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap", marginTop: 18 }}>
            <button onClick={generate} disabled={busy || meds.length === 0} style={generateBtn(busy || meds.length === 0)}>
              {busy ? t("loading") : (timeline.length ? t("regenerate_btn") : t("generate_btn"))}
            </button>
            {stale && <span style={staleHint}>⚠️ {t("regenerate_btn")}</span>}
          </div>
        </div>

        {/* right: warnings + timeline */}
        <div>
          {warnings.length > 0 && (
            <div style={{ ...card, padding: 18, marginBottom: 16 }}>
              <div style={sectionTitle}>{t("interaction_warnings")}</div>
              <div style={{ display: "flex", flexDirection: "column", gap: 10, marginTop: 12 }}>
                {warnings.map((w, i) => {
                  const high = w.severity === "high"
                  return (
                    <div key={i} style={warnCard(high)}>
                      <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 5 }}>
                        <AlertTriangle size={15} color={high ? T.danger : T.amber} />
                        <strong style={{ color: high ? T.danger : "#b45309", fontSize: 12.5 }}>{high ? t("severity_high") : t("severity_moderate")}</strong>
                        <span style={{ fontSize: 13, color: T.text, fontWeight: 700 }}>{w.drug_a} ↔ {w.drug_b}</span>
                      </div>
                      {w.clinical_effect && <div style={{ fontSize: 12.5, color: "#475569", lineHeight: 1.5 }}>{w.clinical_effect}</div>}
                      <div style={{ fontSize: 11.5, color: T.muted, marginTop: 6 }}>
                        {w.applied_gap ? `${t("gap_applied")} (${w.recommended_gap_hours}h)` : t("gap_manual")}
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          )}

          {timeline.length > 0 ? (
            <div style={{ ...card, padding: 20 }}>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                <div style={sectionTitle}>{t("your_timeline")}</div>
                <a href={SCHEDULE_ICS_URL} style={exportLink}><Download size={14} /> {t("export_calendar")}</a>
              </div>
              <div style={{ marginTop: 14 }}>
                {timeline.map((item, i) => (
                  <div key={i} style={{ display: "flex", gap: 14 }}>
                    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", width: 56 }}>
                      <div style={timeChip}>{item.time}</div>
                      {i < timeline.length - 1 && <div style={{ flex: 1, width: 2, background: T.border, minHeight: 14 }} />}
                    </div>
                    <div style={{ ...doseCard, opacity: 1 }}>
                      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                        <Pill size={15} color={T.green} />
                        <strong style={{ color: T.text, fontSize: 14 }}>{item.drug_name}</strong>
                      </div>
                      {item.meal_note && <div style={{ fontSize: 12, color: T.muted, marginTop: 4 }}>🍽️ {item.meal_note}</div>}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div style={{ ...card, padding: 30, textAlign: "center", color: T.faint, fontSize: 13.5, border: `1px dashed ${T.border}`, boxShadow: "none" }}>
              📅 {t("schedule_intro")}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

const h1 = { fontSize: 24, fontWeight: 800, color: T.text, margin: 0 }
const sectionTitle = { fontSize: 14.5, fontWeight: 700, color: T.text }
const dropdown = { border: `1px solid ${T.border}`, borderRadius: 10, marginTop: 6, overflow: "hidden", background: "#fff", boxShadow: T.shadow }
const dropItem = { display: "flex", alignItems: "center", justifyContent: "space-between", padding: "10px 12px", fontSize: 13, cursor: "pointer", borderBottom: `1px solid ${T.surfaceAlt}`, color: T.text }
const medRow = { display: "flex", alignItems: "center", justifyContent: "space-between", background: T.surfaceAlt, border: `1px solid ${T.border}`, borderRadius: 11, padding: "10px 14px" }
const removeBtn = { display: "flex", alignItems: "center", gap: 6, padding: "6px 12px", borderRadius: 8, background: "#fff", color: T.danger, border: "1px solid #fecaca", fontSize: 12.5, fontWeight: 600, cursor: "pointer" }
const staleHint = { fontSize: 12.5, color: "#b45309", background: "#fffbeb", border: "1px solid #fde68a", padding: "8px 12px", borderRadius: 8, fontWeight: 600 }
const generateBtn = (disabled) => ({ padding: "12px 22px", borderRadius: 12, background: disabled ? "#cbd5e1" : T.gradient, color: "#fff", border: "none", fontSize: 14, fontWeight: 700, cursor: disabled ? "not-allowed" : "pointer", boxShadow: disabled ? "none" : T.shadowGreen })
const warnCard = (high) => ({ background: high ? "#fef2f2" : "#fffbeb", border: `1px solid ${high ? "#fecaca" : "#fde68a"}`, borderRadius: 12, padding: 13 })
const timeChip = { background: T.forest, color: "#fff", fontSize: 12, fontWeight: 700, padding: "6px 9px", borderRadius: 8, whiteSpace: "nowrap" }
const doseCard = { flex: 1, background: T.surfaceAlt, border: `1px solid ${T.border}`, borderRadius: 12, padding: "11px 15px", marginBottom: 14 }
const errorBox = { color: T.danger, fontSize: 13, background: "#fef2f2", padding: "8px 10px", borderRadius: 8, marginTop: 10 }
const exportLink = { display: "flex", alignItems: "center", gap: 6, fontSize: 12, color: T.green, textDecoration: "none", fontWeight: 600 }
