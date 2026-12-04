import type { ChatRecord } from "../storage/db";
import { Icon } from "./icons";

interface SidebarProps {
  open: boolean;
  chats: ChatRecord[];
  activeChatId: string | null;
  temporary: boolean;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  onSelectChat: (id: string) => void;
  onNewChat: () => void;
  onToggleTemporary: () => void;
  onDeleteChat: (id: string) => void;
  onOpenSettings: () => void;
  onCloseMobile: () => void;
}

function groupChats(chats: ChatRecord[]): { label: string; items: ChatRecord[] }[] {
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const startOfYesterday = startOfToday - 86_400_000;
  const startOfWeek = startOfToday - 7 * 86_400_000;

  const groups: Record<string, ChatRecord[]> = {
    Today: [],
    Yesterday: [],
    "Previous 7 days": [],
    Older: [],
  };

  for (const chat of chats) {
    if (chat.updatedAt >= startOfToday) groups.Today.push(chat);
    else if (chat.updatedAt >= startOfYesterday) groups.Yesterday.push(chat);
    else if (chat.updatedAt >= startOfWeek) groups["Previous 7 days"].push(chat);
    else groups.Older.push(chat);
  }

  return Object.entries(groups)
    .filter(([, items]) => items.length > 0)
    .map(([label, items]) => ({ label, items }));
}

export function Sidebar({
  open,
  chats,
  activeChatId,
  temporary,
  searchQuery,
  onSearchChange,
  onSelectChat,
  onNewChat,
  onToggleTemporary,
  onDeleteChat,
  onOpenSettings,
  onCloseMobile,
}: SidebarProps) {
  if (!open) return null;

  const grouped = groupChats(chats);

  return (
    <>
      <div className="sidebar-backdrop" onClick={onCloseMobile} aria-hidden="true" />
      <aside className="chat-sidebar" aria-label="Chat history">
        <div className="sidebar-head">
          <strong style={{ fontSize: "var(--fs-1)" }}>Chats</strong>
          <div style={{ display: "flex", gap: "var(--s1)" }}>
            <button
              type="button"
              className="btn btn-primary"
              style={{ padding: "6px 12px", fontSize: "0.85rem", minHeight: 34 }}
              onClick={onNewChat}
            >
              + New chat
            </button>
          </div>
        </div>

        <button
          type="button"
          className={`btn ${temporary ? "btn-primary" : "btn-secondary"}`}
          style={{ width: "100%", justifyContent: "space-between", padding: "7px 12px", fontSize: "0.85rem", minHeight: 36 }}
          onClick={onToggleTemporary}
          aria-pressed={temporary}
        >
          <span>Temporary chat</span>
          <span style={{ fontSize: "0.75rem", opacity: 0.85 }}>{temporary ? "ON" : "OFF"}</span>
        </button>

        <input
          type="search"
          className="sidebar-search"
          placeholder="Search chats & reports…"
          value={searchQuery}
          onChange={(e) => onSearchChange(e.target.value)}
          aria-label="Search chats and reports"
        />

        <div className="sidebar-list">
          {grouped.length === 0 ? (
            <p className="muted" style={{ fontSize: "var(--fs-0)", padding: "8px 4px" }}>
              {searchQuery.trim() ? "No matching chats." : "No saved chats on this device yet."}
            </p>
          ) : (
            grouped.map((g) => (
              <div key={g.label}>
                <div className="sidebar-group-label">{g.label}</div>
                <div style={{ display: "flex", flexDirection: "column", gap: 2 }}>
                  {g.items.map((chat) => {
                    const active = chat.id === activeChatId && !temporary;
                    return (
                      <div key={chat.id} style={{ display: "flex", alignItems: "center", gap: 4 }}>
                        <button
                          type="button"
                          className={`sidebar-item ${active ? "active" : ""}`}
                          onClick={() => onSelectChat(chat.id)}
                          title={chat.title}
                        >
                          <span className="sidebar-item-title">{chat.title || "Untitled chat"}</span>
                          {chat.fileCount > 0 && (
                            <span
                              style={{
                                fontSize: "0.72rem",
                                padding: "1px 6px",
                                borderRadius: 999,
                                background: "var(--sage)",
                                color: "var(--ink-2)",
                              }}
                              title={`${chat.fileCount} attached file(s)`}
                            >
                              {chat.fileCount}
                            </span>
                          )}
                        </button>
                        <button
                          type="button"
                          className="icon-btn"
                          style={{ width: 30, height: 30, minWidth: 30, minHeight: 30 }}
                          aria-label={`Delete ${chat.title}`}
                          title="Delete chat"
                          onClick={() => onDeleteChat(chat.id)}
                        >
                          <Icon name="trash" size={14} />
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))
          )}
        </div>

        <div className="sidebar-foot">
          <button
            type="button"
            className="btn btn-secondary"
            style={{ width: "100%", padding: "8px 12px", fontSize: "0.85rem", minHeight: 36 }}
            onClick={onOpenSettings}
          >
            Settings &amp; device data
          </button>
        </div>
      </aside>
    </>
  );
}
