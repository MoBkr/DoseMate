import { useEffect, useState } from "react"
import { useNavigate } from "react-router-dom"
import { Pill, Search, X, AlertTriangle, MessageSquare } from "lucide-react"
import { getCatalog, getDrugInfo } from "../api"
import { useI18n } from "../i18n/I18nContext"
import { T, card, input as inputStyle, pageWrap } from "../theme"

export default function MedsLibrary() {
  const { t } = useI18n()
  const navigate = useNavigate()
  const [drugs, setDrugs] = useState([])
  const [search, setSearch] = useState("")
  const [selected, setSelected] = useState(null)
  const [loading, setLoading] = useState(false)

  useEffect(() => { getCatalog().then(setDrugs).catch(() => {}) }, [])

  const filtered = drugs.filter((d) => {
    const q = search.toLowerCase()
    return !q || d.drug_name.toLowerCase().includes(q) || (d.generic_name || "").toLowerCase().includes(q) || (d.drug_class || "").toLowerCase().includes(q)
  })

  const open = async (name) => {
    setLoading(true); setSelected({ drug_name: name })
    try { setSelected(await getDrugInfo(name)) } catch { /* ignore */ } finally { setLoading(false) }
  }

  return (
    <div style={pageWrap()} className="dm-fade-in">
      <h1 style={{ fontSize: 24, fontWeight: 800, color: T.text, margin: 0 }}>{t("meds_library_title")}</h1>
      <p style={{ color: T.muted, marginTop: 4, fontSize: 14 }}>{t("meds_library_intro")}</p>

      <div style={{ position: "relative", maxWidth: 380, marginTop: 18 }}>
        <Search size={15} color={T.faint} style={{ position: "absolute", insetInlineStart: 12, top: 13 }} />
        <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder={t("search_medicine")} style={{ ...inputStyle, paddingInlineStart: 36 }} />
      </div>

      <div style={grid}>
        {filtered.map((d) => (
          <div key={d.drug_name} onClick={() => open(d.drug_name)} style={drugCard}
            onMouseEnter={(e) => { e.currentTarget.style.boxShadow = T.shadowMd; e.currentTarget.style.transform = "translateY(-2px)" }}
            onMouseLeave={(e) => { e.currentTarget.style.boxShadow = T.shadow; e.currentTarget.style.transform = "none" }}>
            <div style={pillIcon}><Pill size={18} color={T.green} /></div>
            <div style={{ minWidth: 0 }}>
              <div style={{ fontSize: 14.5, fontWeight: 700, color: T.text }}>{d.drug_name}</div>
              <div style={{ fontSize: 11.5, color: T.faint, marginTop: 2, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{d.drug_class}</div>
            </div>
          </div>
        ))}
      </div>

      {selected && (
        <DrugModal info={selected} loading={loading} t={t} onClose={() => setSelected(null)}
          onAsk={() => navigate("/chat")} />
      )}
    </div>
  )
}

function DrugModal({ info, loading, t, onClose, onAsk }) {
  const Section = ({ title, children }) => (
    <div style={{ marginTop: 16 }}>
      <div style={{ fontSize: 13, fontWeight: 700, color: T.text, marginBottom: 6 }}>{title}</div>
      {children}
    </div>
  )
  const List = ({ items }) => (
    <ul style={{ margin: 0, paddingInlineStart: 18, color: T.muted, fontSize: 13, lineHeight: 1.7 }}>
      {(items || []).map((x, i) => <li key={i}>{x}</li>)}
    </ul>
  )

  return (
    <div style={overlay} onClick={onClose}>
      <div style={modal} className="dm-slide-up" onClick={(e) => e.stopPropagation()}>
        <div style={mHeader}>
          <div>
            <div style={{ fontSize: 20, fontWeight: 800 }}>💊 {info.drug_name}</div>
            {info.generic_name && <div style={{ fontSize: 12.5, color: "rgba(255,255,255,.85)", marginTop: 2 }}>{info.generic_name} · {info.drug_class}</div>}
          </div>
          <button onClick={onClose} style={closeBtn}><X size={18} /></button>
        </div>

        <div style={mBody}>
          {loading ? <p style={{ color: T.faint }}>{t("loading")}</p> : (
            <>
              {info.uses?.length > 0 && <Section title={t("info_uses")}><List items={info.uses} /></Section>}

              <Section title={t("info_how_to_take")}>
                <div style={infoCard}>
                  {info.usual_adult_dose && <p style={p}>💊 {info.usual_adult_dose}</p>}
                  {info.usual_adult_frequency && <p style={p}>⏰ {info.usual_adult_frequency}</p>}
                  {info.meal_relation && <p style={p}>🍽️ {info.meal_relation}</p>}
                </div>
              </Section>

              {info.major_drug_interactions?.length > 0 && (
                <Section title={t("info_interactions")}>
                  <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                    {info.major_drug_interactions.map((it, i) => {
                      const high = it.severity === "high"
                      return (
                        <div key={i} style={{ background: high ? "#fef2f2" : "#fffbeb", border: `1px solid ${high ? "#fecaca" : "#fde68a"}`, borderRadius: 10, padding: 10 }}>
                          <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12.5, fontWeight: 700, color: high ? T.danger : "#b45309" }}>
                            <AlertTriangle size={13} /> {it.interacting_drug}
                          </div>
                          {it.clinical_effect && <div style={{ fontSize: 12, color: "#475569", marginTop: 3 }}>{it.clinical_effect}</div>}
                        </div>
                      )
                    })}
                  </div>
                </Section>
              )}

              {info.common_side_effects?.length > 0 && <Section title={t("info_side_common")}><List items={info.common_side_effects} /></Section>}
              {info.serious_side_effects?.length > 0 && <Section title={t("info_side_serious")}><List items={info.serious_side_effects} /></Section>}
              {info.warnings?.length > 0 && <Section title={t("info_warnings")}><List items={info.warnings} /></Section>}
              {info.missed_dose_instructions && <Section title={t("info_missed")}><p style={p}>{info.missed_dose_instructions}</p></Section>}
              {info.storage_instructions && <Section title={t("info_storage")}><p style={p}>{info.storage_instructions}</p></Section>}

              <button onClick={onAsk} style={askBtn}><MessageSquare size={15} /> {t("ask_dosemate")}</button>
            </>
          )}
        </div>
      </div>
    </div>
  )
}

const grid = { display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(210px, 1fr))", gap: 12, marginTop: 18 }
const drugCard = { ...card, padding: 14, display: "flex", alignItems: "center", gap: 12, cursor: "pointer", transition: "transform .12s, box-shadow .12s" }
const pillIcon = { width: 40, height: 40, borderRadius: 11, background: "#f0fdf4", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }
const overlay = { position: "fixed", inset: 0, background: "rgba(15,23,42,.5)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 2500, backdropFilter: "blur(3px)", padding: 16 }
const modal = { width: "100%", maxWidth: 560, maxHeight: "88vh", background: "#fff", borderRadius: 22, overflow: "hidden", display: "flex", flexDirection: "column", boxShadow: T.shadowLg }
const mHeader = { background: T.gradient, color: "#fff", padding: "20px 22px", display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12 }
const closeBtn = { background: "rgba(255,255,255,.2)", border: "none", color: "#fff", width: 32, height: 32, borderRadius: 10, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }
const mBody = { padding: 22, overflowY: "auto" }
const infoCard = { background: T.surfaceAlt, border: `1px solid ${T.border}`, borderRadius: 10, padding: "10px 14px" }
const p = { margin: "4px 0", fontSize: 13, color: T.muted, lineHeight: 1.55 }
const askBtn = { marginTop: 22, width: "100%", display: "flex", alignItems: "center", justifyContent: "center", gap: 8, padding: "12px", borderRadius: 12, border: "none", background: T.gradient, color: "#fff", fontSize: 14, fontWeight: 700, cursor: "pointer", boxShadow: T.shadowGreen }
