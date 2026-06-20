import { useEffect, useState, useRef, forwardRef, useImperativeHandle } from "react"
import { useNavigate, useLocation } from "react-router-dom"
import {
  MessageSquare, Plus, LayoutDashboard, CalendarClock, CheckSquare,
  Trophy, User, LogOut, Trash2, MoreVertical, HelpCircle, BookOpen,
} from "lucide-react"
import { getConversations, createConversation } from "../api"
import { useAuth } from "../auth/AuthContext"
import { useI18n } from "../i18n/I18nContext"
import HelpGuide from "./HelpGuide"
import { T } from "../theme"

const Sidebar = forwardRef(function Sidebar(
  { activeConversationId, onSelectConversation, onNewConversation, onDeleteConversation },
  ref
) {
  const [conversations, setConversations] = useState([])
  const [menu, setMenu] = useState(null)       // { x, y, convId }
  const [showHelp, setShowHelp] = useState(false)
  const navigate = useNavigate()
  const location = useLocation()
  const { logout, user } = useAuth()
  const { t } = useI18n()

  const topNav = [
    { icon: LayoutDashboard, label: t("nav_dashboard"), path: "/dashboard" },
    { icon: MessageSquare, label: t("nav_chat"), path: "/chat" },
    { icon: CalendarClock, label: t("nav_schedule"), path: "/schedule" },
    { icon: CheckSquare, label: t("nav_today"), path: "/today" },
    { icon: BookOpen, label: t("nav_medicines"), path: "/medicines" },
    { icon: Trophy, label: t("nav_leaderboard"), path: "/leaderboard" },
    { icon: User, label: t("nav_profile"), path: "/profile" },
  ]

  useImperativeHandle(ref, () => ({
    refresh: loadConversations,
    updateTitle: (id, title) =>
      setConversations((prev) => prev.map((c) => (c.id === id ? { ...c, title } : c))),
  }))

  useEffect(() => { loadConversations() }, [])
  useEffect(() => { loadConversations() }, [activeConversationId])
  useEffect(() => {
    const close = () => setMenu(null)
    document.addEventListener("click", close)
    return () => document.removeEventListener("click", close)
  }, [])

  const loadConversations = async () => {
    try { setConversations(await getConversations()) } catch (e) { console.error(e) }
  }

  const handleNew = async () => {
    if (onNewConversation) {
      const id = await createConversation()
      await loadConversations()
      onNewConversation(id)
    } else {
      navigate("/chat")
    }
  }

  const handleSelect = (id) => onSelectConversation ? onSelectConversation(id) : navigate("/chat")

  const openMenu = (e, convId) => {
    e.stopPropagation()
    const r = e.currentTarget.getBoundingClientRect()
    setMenu({ x: r.left, y: r.bottom + 4, convId })
  }

  const handleDelete = async () => {
    if (!menu) return
    if (onDeleteConversation) await onDeleteConversation(menu.convId)
    await loadConversations()
    setMenu(null)
  }

  return (
    <div style={wrap}>
      {/* brand */}
      <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "2px 6px 0" }}>
        <div style={logo}>💊</div>
        <div>
          <div style={{ fontSize: 16, fontWeight: 800, color: T.text, lineHeight: 1 }}>DoseMate</div>
          <div style={{ fontSize: 9.5, color: T.faint, letterSpacing: ".1em", marginTop: 3 }}>{t("portal_subtitle")}</div>
        </div>
      </div>

      <button onClick={handleNew} style={newBtn}>
        <Plus size={16} /> New Chat
      </button>

      <div style={{ display: "flex", flexDirection: "column", gap: 3 }}>
        {topNav.map(({ icon: Icon, label, path }) => {
          const active = location.pathname === path
          return (
            <div key={path} onClick={() => navigate(path)} style={navItem(active)}>
              <Icon size={17} /> {label}
            </div>
          )
        })}
      </div>

      {/* recent chats */}
      <div style={{ marginTop: 20, flex: 1, overflowY: "auto", minHeight: 0 }}>
        <div style={sectionLabel}>RECENT CHATS</div>
        <div style={{ display: "flex", flexDirection: "column", gap: 2 }}>
          {conversations.map((conv) => {
            const active = activeConversationId === conv.id
            return (
              <div key={conv.id} onClick={() => handleSelect(conv.id)} style={chatRow(active)}
                onMouseEnter={(e) => { e.currentTarget.querySelector(".dots").style.opacity = 1 }}
                onMouseLeave={(e) => { e.currentTarget.querySelector(".dots").style.opacity = 0 }}>
                <MessageSquare size={13} style={{ flexShrink: 0 }} />
                <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", flex: 1 }}>
                  {conv.title || `Consultation #${conv.number ?? conv.id}`}
                </span>
                <button className="dots" onClick={(e) => openMenu(e, conv.id)} style={dotsBtn}>
                  <MoreVertical size={15} />
                </button>
              </div>
            )
          })}
        </div>
      </div>

      {/* footer: help + user + logout */}
      <div style={{ marginTop: "auto", paddingTop: 10, borderTop: `1px solid ${T.border}` }}>
        <div onClick={() => setShowHelp(true)} style={navItem(false)}>
          <HelpCircle size={17} /> {t("help")}
        </div>
        <div style={userRow}>
          <div style={avatar}>{(user?.name || "U").charAt(0).toUpperCase()}</div>
          <div style={{ flex: 1, overflow: "hidden" }}>
            <div style={{ fontSize: 12.5, fontWeight: 600, color: T.text, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{user?.name || "User"}</div>
            <div style={{ fontSize: 10.5, color: T.faint, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{user?.email}</div>
          </div>
          <button onClick={logout} style={logoutBtn} title={t("nav_logout")}><LogOut size={15} /></button>
        </div>
      </div>

      {menu && (
        <div style={{ position: "fixed", top: menu.y, left: menu.x, ...menuBox }}>
          <div onClick={handleDelete} style={menuItem}
            onMouseEnter={(e) => (e.currentTarget.style.background = "#fef2f2")}
            onMouseLeave={(e) => (e.currentTarget.style.background = "transparent")}>
            <Trash2 size={14} /> Delete chat
          </div>
        </div>
      )}

      {showHelp && <HelpGuide onClose={() => setShowHelp(false)} />}
    </div>
  )
})

const wrap = { width: 240, height: "100%", background: T.surface, borderInlineEnd: `1px solid ${T.border}`, display: "flex", flexDirection: "column", padding: "20px 14px", flexShrink: 0, gap: 18 }
const logo = { width: 38, height: 38, borderRadius: 12, background: T.gradient, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 19, boxShadow: T.shadowGreen }
const newBtn = { display: "flex", alignItems: "center", justifyContent: "center", gap: 7, padding: "11px", borderRadius: 12, background: T.gradient, color: "#fff", border: "none", fontSize: 13.5, fontWeight: 600, cursor: "pointer", boxShadow: T.shadowGreen }
const navItem = (active) => ({
  display: "flex", alignItems: "center", gap: 11, padding: "10px 12px", borderRadius: 11,
  cursor: "pointer", fontSize: 13.5, fontWeight: active ? 700 : 500,
  background: active ? "#f0fdf4" : "transparent", color: active ? T.green : T.muted,
})
const sectionLabel = { fontSize: 9.5, fontWeight: 700, color: T.faint, letterSpacing: ".09em", marginBottom: 8, paddingInlineStart: 4 }
const chatRow = (active) => ({
  display: "flex", alignItems: "center", gap: 8, padding: "8px 8px 8px 12px", borderRadius: 9,
  cursor: "pointer", fontSize: 12.5, userSelect: "none",
  background: active ? "#f0fdf4" : "transparent", color: active ? T.green : T.muted,
  fontWeight: active ? 600 : 400,
})
const dotsBtn = { opacity: 0, background: "transparent", border: "none", color: T.faint, cursor: "pointer", padding: 2, borderRadius: 6, transition: "opacity .15s", flexShrink: 0, display: "flex" }
const userRow = { display: "flex", alignItems: "center", gap: 9, padding: "9px 8px", marginTop: 2 }
const avatar = { width: 32, height: 32, borderRadius: "50%", background: T.gradient, color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 14, fontWeight: 700, flexShrink: 0 }
const logoutBtn = { background: "transparent", border: "none", color: T.faint, cursor: "pointer", padding: 6, borderRadius: 8, display: "flex" }
const menuBox = { background: "#fff", border: `1px solid ${T.border}`, borderRadius: 10, boxShadow: T.shadowMd, zIndex: 1000, overflow: "hidden", minWidth: 150 }
const menuItem = { display: "flex", alignItems: "center", gap: 8, padding: "10px 14px", cursor: "pointer", color: T.danger, fontSize: 13, fontWeight: 600 }

export default Sidebar
