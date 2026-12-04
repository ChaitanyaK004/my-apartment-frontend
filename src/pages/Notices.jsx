import { useEffect, useMemo, useState } from "react";
import { useLocation } from "react-router-dom";
import { apiRequest } from "../services/api";
import { getCachedData, setCachedData } from "../services/cache";
import { ROLES } from "../config/access";
import usePersistedDetailClosed from "../utils/usePersistedDetailClosed";
import {
  BarChart2,
  BellRing,
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronDown,
  Clock,
  FileText,
  Lock,
  Megaphone,
  Pin,
  Plus,
  Search,
  Trash2,
  TrendingUp,
  Users,
  Vote,
  X,
} from "lucide-react";

const noticeSeed = [
  {
    id: "NT-105",
    type: "Poll",
    title: "Community Poll: Weekend Clubhouse Movie Night",
    category: "Community",
    date: "15 Jun 2026",
    audience: "All Residents",
    pinned: true,
    reads: 96,
    body: "We are organizing an open-air community movie night for residents this weekend! Please vote for your preferred day and time so the management committee can arrange seating and refreshments.",
    pollOptions: [
      { text: "Saturday 7:00 PM (Bollywood Night)", votes: 14, percentage: 58 },
      { text: "Sunday 6:30 PM (Family Animation)", votes: 7, percentage: 29 },
      { text: "Friday 8:00 PM (Hollywood Action)", votes: 3, percentage: 13 },
    ],
    totalVotes: 24,
    voters: [],
  },
  {
    id: "NT-104",
    title: "Scheduled Water Supply Maintenance",
    category: "Maintenance",
    date: "30 May 2026",
    audience: "All Residents",
    pinned: true,
    reads: 214,
    body: "Water supply will be temporarily unavailable from 10:00 AM to 1:00 PM on Saturday due to scheduled pipeline maintenance. Please store sufficient water in advance.",
  },
  {
    id: "NT-103",
    title: "Annual General Meeting 2026",
    category: "Community",
    date: "28 May 2026",
    audience: "All Owners",
    pinned: false,
    reads: 178,
    body: "The Annual General Meeting will be held on 15 June 2026 at 5:00 PM in the Clubhouse. The agenda and supporting documents will be shared shortly.",
  },
  {
    id: "NT-102",
    title: "New Visitor Entry Guidelines",
    category: "Security",
    date: "25 May 2026",
    audience: "All Residents",
    pinned: false,
    reads: 203,
    body: "All visitors must be pre-approved through the society portal. Please ensure delivery partners and service providers have the correct flat number before arrival.",
  },
  {
    id: "NT-101",
    title: "Swimming Pool Timings Revised",
    category: "Facilities",
    date: "22 May 2026",
    audience: "All Residents",
    pinned: false,
    reads: 165,
    body: "Swimming pool timings are now 7:00 AM to 8:00 PM. Children below 12 years must be accompanied by an adult.",
  },
  {
    id: "NT-100",
    title: "June Maintenance Payment Reminder",
    category: "Payments",
    date: "20 May 2026",
    audience: "All Residents",
    pinned: false,
    reads: 190,
    body: "Kindly complete your June maintenance payment by 5 June 2026 to avoid a late payment charge.",
  },
];

const categoryClass = (name) => (name ? name.toLowerCase() : "community");

const toLocalDateTimeInput = (ms) => {
  const d = new Date(ms);
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

function getPollDeadlineInfo(item, nowMs) {
  if (!item || item.type !== "Poll" || !item.pollDeadline) return null;
  const dl = new Date(item.pollDeadline);
  if (Number.isNaN(dl.getTime())) return null;
  const formatted =
    item.pollDeadlineFormatted ||
    dl.toLocaleString("en-IN", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
  const diff = dl.getTime() - nowMs;
  if (diff <= 0) {
    return { isClosed: true, shortLabel: "Closed", label: `Voting closed on ${formatted}`, formatted };
  }
  let shortLabel;
  if (diff < 60 * 60_000) {
    shortLabel = `Ends in ${Math.max(1, Math.ceil(diff / 60_000))}m`;
  } else if (diff < 24 * 3600_000) {
    const hrs = Math.floor(diff / 3600_000);
    const mins = Math.floor((diff % 3600_000) / 60_000);
    shortLabel = mins > 0 ? `Ends in ${hrs}h ${mins}m` : `Ends in ${hrs}h`;
  } else {
    shortLabel = `Ends in ${Math.ceil(diff / (24 * 3600_000))}d`;
  }
  return { isClosed: false, shortLabel, label: `Voting closes ${formatted}`, formatted };
}

function Notices({ user: propUser }) {
  const storedUser = (() => {
    try {
      return JSON.parse(localStorage.getItem("smartSocietyUser") || localStorage.getItem("user") || "{}");
    } catch {
      return {};
    }
  })();
  const user = propUser || storedUser;
  const userRole = String(user?.role || "").toLowerCase();
  const isAdmin = userRole === "admin" || userRole === "secretary" || user?.role === ROLES.ADMIN;
  const isStaff = userRole.includes("staff") || userRole.includes("guard") || user?.role === "Maintenance Staff" || user?.role === "Security Guard";
  const currentVoterId = useMemo(() => {
    let clientVoterTag = "";
    try {
      clientVoterTag = localStorage.getItem("society_voter_client_id");
      if (!clientVoterTag) {
        clientVoterTag = "voter_" + Date.now().toString(36) + "_" + Math.random().toString(36).slice(2, 6);
        localStorage.setItem("society_voter_client_id", clientVoterTag);
      }
    } catch {
      clientVoterTag = "voter_device";
    }
    return user?.username ? `${user.username}${user.flat ? `_${user.flat}` : ""}` : (user?.email || user?.name || clientVoterTag);
  }, [user]);

  const location = useLocation();
  const targetSelectedId = location.state?.selectedId || null;

  const [notices, setNotices] = useState(() => getCachedData("notices", noticeSeed));
  const [selected, setSelected] = useState(() => {
    const list = getCachedData("notices", noticeSeed);
    if (targetSelectedId) {
      const hit = list.find((it) => it.id === targetSelectedId);
      if (hit) return hit;
    }
    return list[0] || null;
  });
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("All Categories");
  const [showForm, setShowForm] = useState(false);
  const [acknowledged, setAcknowledged] = useState([]);
  const [toastNotice, setToastNotice] = useState("");
  const [formType, setFormType] = useState(isAdmin ? "Notice" : "Suggestion");
  const [pollOptions, setPollOptions] = useState(["", ""]);
  const [pollDeadline, setPollDeadline] = useState("");
  const [now, setNow] = useState(() => Date.now());
  const [detailClosed, setDetailClosed] = usePersistedDetailClosed("notices", user);
  const [confirmDeleteNotice, setConfirmDeleteNotice] = useState(null);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => window.clearInterval(timer);
  }, []);

  const notify = (message) => {
    setToastNotice(message);
    window.setTimeout(() => setToastNotice(""), 2800);
  };

  const handleDeleteNotice = (noticeToDelete) => {
    if (!noticeToDelete) return;
    setConfirmDeleteNotice(noticeToDelete);
  };

  const canDeleteItem = (item) =>
    Boolean(
      item &&
        (isAdmin ||
          (item.type === "Suggestion" &&
            (item.createdBy === user?.name || item.createdBy === user?.username)))
    );

  const executeDeleteNotice = async () => {
    if (!confirmDeleteNotice) return;
    const noticeToDelete = confirmDeleteNotice;
    setConfirmDeleteNotice(null);
    const isPoll = noticeToDelete.type === "Poll";

    try {
      await apiRequest(`/notices/${noticeToDelete.id}`, { method: "DELETE" });
    } catch (err) {
      if (err?.status === 403) {
        notify(err.message || "You do not have permission to delete this item.");
        return;
      }
      console.warn("Backend notice deletion fallback:", err);
    }

    setNotices((prev) => {
      const remaining = prev.filter((n) => n.id !== noticeToDelete.id);
      setCachedData("notices", remaining);
      if (selected?.id === noticeToDelete.id) {
        setSelected(remaining.length > 0 ? remaining[0] : null);
      }
      return remaining;
    });
    notify(`${isPoll ? "Poll" : noticeToDelete.type === "Suggestion" ? "Suggestion" : "Notice"} deleted successfully.`);
  };

  useEffect(() => {
    if (targetSelectedId) {
      setDetailClosed(false);
    }
    apiRequest("/notices", { noCache: true })
      .then((items) => {
        if (Array.isArray(items)) {
          setNotices(items);
          setCachedData("notices", items);
          setSelected((prev) => {
            if (targetSelectedId) {
              const direct = items.find((it) => it.id === targetSelectedId);
              if (direct) return direct;
            }
            if (prev) {
              const matched = items.find((it) => it.id === prev.id);
              if (matched) return matched;
            }
            return items[0] || null;
          });
        }
      })
      .catch(() => notify("Using offline notice data while the backend is unavailable."));
  }, [targetSelectedId]);

  const shown = useMemo(() => {
    return notices.filter((item) => {
      const matchSearch = `${item.title} ${item.category} ${item.audience} ${item.type || ""}`
        .toLowerCase()
        .includes(search.toLowerCase());

      if (!matchSearch) return false;

      if (filter === "All Categories") return true;
      if (filter === "Polls & Voting") return item.type === "Poll";
      return item.category === filter;
    });
  }, [notices, search, filter]);

  const publish = async (event) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);

    let cleanOptions = [];
    let deadlineIso;
    if (formType === "Poll") {
      cleanOptions = pollOptions.map((o) => o.trim()).filter(Boolean);
      if (cleanOptions.length < 2) {
        notify("Please enter at least 2 poll choices.");
        return;
      }
      if (pollDeadline) {
        const dl = new Date(pollDeadline);
        if (Number.isNaN(dl.getTime()) || dl <= new Date()) {
          notify("Please select a future date and time for the poll deadline.");
          return;
        }
        deadlineIso = dl.toISOString();
      }
    }

    try {
      const item = await apiRequest("/notices", {
        method: "POST",
        body: JSON.stringify({
          type: formType,
          title: data.get("title"),
          category: data.get("category"),
          audience: data.get("audience"),
          body: data.get("body"),
          pinned: isAdmin && data.get("pinned") === "on",
          pollOptions: cleanOptions,
          ...(deadlineIso ? { pollDeadline: deadlineIso } : {}),
        }),
      });

      setNotices((list) => {
        const next = [item, ...list];
        setCachedData("notices", next);
        return next;
      });
      setSelected(item);
      setDetailClosed(false);
      setShowForm(false);
      setFormType(isAdmin ? "Notice" : "Suggestion");
      setPollOptions(["", ""]);
      setPollDeadline("");
      notify(formType === "Poll" ? "Community poll published successfully!" : "Notice published successfully.");
    } catch (err) {
      notify(err.message);
    }
  };

  const acknowledge = async () => {
    if (!acknowledged.includes(selected.id)) {
      setAcknowledged((ids) => [...ids, selected.id]);
      try {
        const updated = await apiRequest(`/notices/${selected.id}/read`, { method: "POST" });
        setNotices((list) => list.map((n) => (n.id === updated.id ? updated : n)));
        setSelected(updated);
      } catch {
        // offline fallback
      }
    }
    notify("Notice acknowledged.");
  };

  const selectedDeadline = useMemo(() => getPollDeadlineInfo(selected, now), [selected, now]);
  const isSelectedPollClosed = Boolean(selectedDeadline?.isClosed);

  const vote = async (index) => {
    if (isStaff) {
      notify("Voting in society polls is restricted to residents only.");
      return;
    }
    if (isSelectedPollClosed) {
      notify("Voting for this poll has closed (deadline passed).");
      return;
    }
    try {
      const updated = await apiRequest(`/notices/${selected.id}/vote`, {
        method: "POST",
        body: JSON.stringify({ optionIndex: index, voter: currentVoterId }),
      });
      setNotices((list) => {
        const next = list.map((n) => (n.id === updated.id ? updated : n));
        setCachedData("notices", next);
        return next;
      });
      setSelected(updated);
      notify("Your vote has been recorded!");
    } catch (err) {
      if (err?.status >= 400 && err?.status < 500) {
        notify(err.message || "Unable to submit vote.");
        return;
      }
      // Offline simulation fallback only when unreachable
      setSelected((prev) => {
        if (!prev || prev.type !== "Poll") return prev;
        const voters = prev.voters || [];
        const alreadyVotedOption = voters.some(
          (v) => v.voter === currentVoterId && v.optionIndex === index
        );
        let nextVoters;
        if (alreadyVotedOption) {
          nextVoters = voters.filter(
            (v) => !(v.voter === currentVoterId && v.optionIndex === index)
          );
        } else {
          nextVoters = [...voters, { voter: currentVoterId, optionIndex: index }];
        }
        const total = nextVoters.length;
        const nextOptions = (prev.pollOptions || []).map((opt, i) => {
          const count = nextVoters.filter((v) => v.optionIndex === i).length;
          return {
            ...opt,
            votes: count,
            percentage: total > 0 ? Math.round((count / total) * 100) : 0,
          };
        });
        const updatedDoc = {
          ...prev,
          voters: nextVoters,
          totalVotes: total,
          pollOptions: nextOptions,
        };
        setNotices((list) => list.map((n) => (n.id === updatedDoc.id ? updatedDoc : n)));
        return updatedDoc;
      });
      notify("Your vote has been saved!");
    }
  };

  // Find user votes on currently selected poll (supports multiple choices/votes)
  const myVotedOptionIndices = useMemo(() => {
    if (!selected || selected.type !== "Poll" || !selected.voters) return [];
    return selected.voters
      .filter(
        (v) =>
          v.voter === currentVoterId ||
          v.voter === user?.username ||
          v.voter === user?.email ||
          v.voter === user?.name ||
          (user?.flat && v.voter && v.voter.includes(user.flat))
      )
      .map((v) => v.optionIndex);
  }, [selected, currentVoterId, user]);

  const hasVotedAny = myVotedOptionIndices.length > 0;

  const selectedTotalVotes = useMemo(() => {
    if (!selected || selected.type !== "Poll") return 0;
    if (typeof selected.totalVotes === "number") return selected.totalVotes;
    return (selected.pollOptions || []).reduce((sum, o) => sum + (o.votes || 0), 0);
  }, [selected]);

  return (
    <div className="notices-page">
      {toastNotice && (
        <div className="notice-toast" role="status">
          {toastNotice}
        </div>
      )}

      <header className="notice-title">
        <div>
          <h1>Notice Board &amp; Polls</h1>
          <p>Stay informed about society updates, vote on community decisions, and share ideas</p>
        </div>
        <div className="notice-header-actions">
          {isAdmin ? (
            <>
              <button
                className="notice-secondary"
                onClick={() => {
                  setFormType("Poll");
                  setPollOptions(["", ""]);
                  setPollDeadline("");
                  setShowForm(true);
                }}
              >
                <Vote size={17} /> Create Poll
              </button>
              <button
                className="notice-primary"
                onClick={() => {
                  setFormType("Notice");
                  setPollDeadline("");
                  setShowForm(true);
                }}
              >
                <Plus size={17} /> Create Notice
              </button>
            </>
          ) : !isStaff ? (
            <button
              className="notice-primary"
              onClick={() => {
                setFormType("Suggestion");
                setPollDeadline("");
                setShowForm(true);
              }}
            >
              <Plus size={17} /> Add Suggestion
            </button>
          ) : null}
        </div>
      </header>

      <div className="notice-stats">
        <NStat icon={<FileText />} value={notices.length} label="Total Notices" color="purple" />
        <NStat
          icon={<Vote />}
          value={notices.filter((n) => n.type === "Poll" && !getPollDeadlineInfo(n, now)?.isClosed).length}
          label="Active Polls"
          color="blue"
        />
        <NStat
          icon={<Pin />}
          value={notices.filter((n) => n.pinned).length}
          label="Pinned Notices"
          color="amber"
        />
        <NStat icon={<BellRing />} value="98%" label="Read Rate" color="green" />
      </div>

      {notices.find((n) => n.pinned) && (
        <section className="notice-featured">
          <div>
            <span>
              <Pin size={14} /> PINNED ANNOUNCEMENT
            </span>
            <h2>{notices.find((n) => n.pinned)?.title}</h2>
            <p>{notices.find((n) => n.pinned)?.body}</p>
            <button onClick={() => { setSelected(notices.find((n) => n.pinned)); setDetailClosed(false); }}>Read Full Details →</button>
          </div>
          <CalendarDays size={58} />
        </section>
      )}

      <div className="notice-layout" style={detailClosed || !selected ? { gridTemplateColumns: "1fr" } : undefined}>
        <section className="notice-list-card">
          <div className="notice-toolbar">
            <label>
              <Search size={17} />
              <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search notices &amp; polls..." />
            </label>
            <div className="notice-filter">
              <select value={filter} onChange={(e) => setFilter(e.target.value)}>
                <option>All Categories</option>
                <option>Polls &amp; Voting</option>
                <option>Community</option>
                <option>Maintenance</option>
                <option>Security</option>
                <option>Facilities</option>
                <option>Payments</option>
              </select>
              <ChevronDown size={15} />
            </div>
          </div>

          <div className="notice-list">
            {shown.map((item) => {
              const isPoll = item.type === "Poll";
              const userVoted = isPoll && item.voters?.some(
                (v) =>
                  v.voter === currentVoterId ||
                  v.voter === user?.username ||
                  v.voter === user?.email ||
                  v.voter === user?.name ||
                  (user?.flat && v.voter && v.voter.includes(user.flat))
              );
              const pollVotesCount = item.totalVotes ?? (item.pollOptions || []).reduce((s, x) => s + (x.votes || 0), 0);
              const itemDeadline = isPoll ? getPollDeadlineInfo(item, now) : null;

              return (
                <div
                  key={item.id}
                  role="button"
                  tabIndex={0}
                  className={`notice-item ${selected?.id === item.id ? "active" : ""}`}
                  onClick={() => {
                    setSelected(item);
                    setDetailClosed(false);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      setSelected(item);
                      setDetailClosed(false);
                    }
                  }}
                >
                  <span className={`notice-icon ${isPoll ? "poll" : categoryClass(item.category)}`}>
                    {isPoll ? <Vote size={18} /> : <Megaphone size={18} />}
                  </span>
                  <span className="notice-item-copy">
                    <b>{item.title}</b>
                    <small style={{ display: "flex", alignItems: "center", gap: 5, flexWrap: "wrap", marginTop: 2 }}>
                      {isPoll && <span className="notice-badge-poll"><Vote size={10} /> Poll</span>}
                      {itemDeadline && (
                        <span className={itemDeadline.isClosed ? "notice-badge-closed" : "notice-badge-deadline"}>
                          {itemDeadline.isClosed ? <Lock size={10} /> : <Clock size={10} />} {itemDeadline.shortLabel}
                        </span>
                      )}
                      {userVoted && <span className="notice-badge-voted"><Check size={10} /> Voted</span>}
                      {isPoll ? `${pollVotesCount} votes` : item.category} · {item.audience}
                    </small>
                    <small>{item.date}</small>
                  </span>
                  <span className="notice-item-actions">
                    {item.pinned && <Pin size={15} className="notice-pin" />}
                    {canDeleteItem(item) && (
                      <button
                        type="button"
                        className="notice-item-delete"
                        title={`Delete ${isPoll ? "Poll" : item.type === "Suggestion" ? "Suggestion" : "Notice"}`}
                        aria-label={`Delete ${item.title}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDeleteNotice(item);
                        }}
                      >
                        <Trash2 size={14} />
                      </button>
                    )}
                  </span>
                </div>
              );
            })}
            {shown.length === 0 && <p className="notice-empty">No notices or polls found.</p>}
          </div>
        </section>

        {!detailClosed && selected && (
          <aside className="notice-detail">
            <div className="notice-detail-head">
              <span className={`notice-category ${selected.type === "Poll" ? "poll" : categoryClass(selected.category)}`}>
                {selected.type === "Poll" ? "COMMUNITY POLL" : selected.category.toUpperCase()}
              </span>
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                {canDeleteItem(selected) && (
                  <button
                    type="button"
                    title={`Delete ${selected.type === "Poll" ? "Poll" : "Notice"}`}
                    onClick={() => handleDeleteNotice(selected)}
                    style={{
                      border: "1px solid rgba(239, 68, 68, 0.38)",
                      background: "rgba(239, 68, 68, 0.14)",
                      color: "#f87171",
                      cursor: "pointer",
                      padding: "6px",
                      borderRadius: "7px",
                      display: "inline-flex",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <Trash2 size={15} />
                  </button>
                )}
                <button
                  type="button"
                  title="Close Notice Details"
                  aria-label="Close Notice Details"
                  onClick={() => setDetailClosed(true)}
                  style={{
                    border: "none",
                    background: "transparent",
                    color: "#94a3b8",
                    cursor: "pointer",
                    padding: "4px",
                    borderRadius: "6px",
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                    transition: "all 0.15s ease",
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.color = "#f87171";
                    e.currentTarget.style.transform = "scale(1.15)";
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.color = "#94a3b8";
                    e.currentTarget.style.transform = "scale(1)";
                  }}
                >
                  <X size={18} />
                </button>
              </div>
            </div>

            <h2>{selected.title}</h2>

            <div className="notice-meta">
              <span>
                <CalendarDays size={14} /> {selected.date}
              </span>
              <span>
                <Users size={14} /> {selected.audience}
              </span>
              {selected.type === "Poll" && (
                <span>
                  <TrendingUp size={14} /> {selectedTotalVotes} {selectedTotalVotes === 1 ? "Vote" : "Votes"}
                </span>
              )}
            </div>

            <p>{selected.body}</p>

            {/* Interactive Poll Component */}
            {selected.type === "Poll" && (
              <div className="poll-detail-card">
                <div className="poll-header-row">
                  <span className="poll-tag">
                    <Vote size={14} /> Society Poll
                  </span>
                  <span className="poll-total-votes">
                    <TrendingUp size={13} /> {selectedTotalVotes} {selectedTotalVotes === 1 ? "Total Vote" : "Total Votes"}
                  </span>
                </div>
                {selectedDeadline && (
                  <div className={`poll-deadline-banner ${selectedDeadline.isClosed ? "closed" : "open"}`}>
                    {selectedDeadline.isClosed ? <Lock size={14} /> : <Clock size={14} />}
                    <span>
                      {selectedDeadline.label}
                      {!selectedDeadline.isClosed ? ` · ${selectedDeadline.shortLabel}` : ""}
                    </span>
                  </div>
                )}
                <p className="poll-prompt">
                  {isSelectedPollClosed
                    ? "🔒 Voting has closed for this poll. Final results are locked:"
                    : isStaff
                    ? "🔒 Live Poll Results (Voting is restricted to society residents):"
                    : "Cast your vote by selecting an option below:"}
                </p>

                <div className="poll-options-grid">
                  {(selected.pollOptions || []).map((opt, i) => {
                    const hasVotedThis = myVotedOptionIndices.includes(i);
                    const pct = opt.percentage !== undefined
                      ? opt.percentage
                      : selectedTotalVotes > 0
                      ? Math.round((opt.votes / selectedTotalVotes) * 100)
                      : 0;
                    const votingLocked = isStaff || isSelectedPollClosed;

                    return (
                      <button
                        type="button"
                        key={i}
                        className={`poll-option-btn ${hasVotedThis ? "voted-active" : ""}`}
                        onClick={votingLocked ? undefined : () => vote(i)}
                        disabled={votingLocked}
                        style={votingLocked ? { cursor: "default", opacity: isSelectedPollClosed && !hasVotedThis ? 0.78 : 1 } : {}}
                      >
                        <div className="poll-progress-fill" style={{ width: `${pct}%` }} />
                        <div className="poll-option-content">
                          <div className="poll-option-left">
                            <span className={`poll-radio-dot ${hasVotedThis ? "checked" : ""}`}>
                              {hasVotedThis && <Check size={12} strokeWidth={3} />}
                            </span>
                            <span className="poll-option-text">{opt.text}</span>
                          </div>
                          <div className="poll-option-right">
                            {hasVotedThis && <span className="your-vote-tag">Your vote</span>}
                            <span className="poll-pct">{pct}%</span>
                            <span className="poll-cnt">({opt.votes} {opt.votes === 1 ? "vote" : "votes"})</span>
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>

                {isSelectedPollClosed ? (
                  <div
                    style={{
                      fontSize: 11.5,
                      color: "#fca5a5",
                      marginTop: 12,
                      padding: "10px 14px",
                      borderRadius: "8px",
                      background: "rgba(239, 68, 68, 0.12)",
                      border: "1px solid rgba(239, 68, 68, 0.3)",
                      display: "flex",
                      alignItems: "center",
                      gap: "8px",
                    }}
                  >
                    🔒 <span>This poll ended on {selectedDeadline?.formatted}. Voting is no longer open.</span>
                  </div>
                ) : isStaff ? (
                  <div
                    style={{
                      fontSize: 11.5,
                      color: "#94a3b8",
                      marginTop: 12,
                      padding: "10px 14px",
                      borderRadius: "8px",
                      background: "rgba(255, 255, 255, 0.05)",
                      border: "1px solid rgba(255, 255, 255, 0.1)",
                      display: "flex",
                      alignItems: "center",
                      gap: "8px",
                    }}
                  >
                    🔒 <span>Voting in community polls is open to society residents only. Staff members can view live tally results.</span>
                  </div>
                ) : hasVotedAny ? (
                  <div className="poll-feedback-footer">
                    <CheckCircle2 size={15} /> Your vote is counted! Tap any choice to vote, or tap again to change your selection.
                  </div>
                ) : (
                  <p style={{ fontSize: 11, color: "#94a3b8", marginTop: 10 }}>
                    ℹ️ Voting is open to all residents. Select an option to cast your vote.
                  </p>
                )}
              </div>
            )}

            <div className="notice-readers">
              <CheckCircle2 size={18} />
              <span>
                <b>{selected.reads} residents</b>
                <small>have viewed this update</small>
              </span>
            </div>

            <button
              className="notice-primary full-width"
              onClick={acknowledge}
              disabled={acknowledged.includes(selected.id)}
            >
              {acknowledged.includes(selected.id) ? (
                <>
                  <CheckCircle2 size={16} /> Acknowledged
                </>
              ) : (
                <>
                  <CheckCircle2 size={16} /> Acknowledge Notice
                </>
              )}
            </button>
            <button className="notice-secondary full-width" onClick={() => notify("Notice shared with your flat members.")}>
              Share with Family
            </button>
            {canDeleteItem(selected) && (
              <button
                type="button"
                className="full-width"
                onClick={() => handleDeleteNotice(selected)}
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: "8px",
                  padding: "10px 16px",
                  marginTop: "10px",
                  background: "rgba(239, 68, 68, 0.15)",
                  color: "#f87171",
                  border: "1px solid rgba(239, 68, 68, 0.4)",
                  borderRadius: "10px",
                  fontWeight: "600",
                  fontSize: "13px",
                  cursor: "pointer",
                }}
              >
                <Trash2 size={15} /> Delete {selected.type === "Poll" ? "Poll" : selected.type === "Suggestion" ? "Suggestion" : "Notice"}
              </button>
            )}
          </aside>
        )}
      </div>

      {/* Notice / Poll Creation Modal */}
      {showForm && (
        <div className="notice-modal-backdrop" onClick={() => setShowForm(false)}>
          <form className="notice-modal" onClick={(e) => e.stopPropagation()} onSubmit={publish}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <h2>{formType === "Poll" ? "Create Community Poll" : isAdmin ? "Create Notice" : "Add Suggestion"}</h2>
              <button type="button" onClick={() => setShowForm(false)}>
                <X size={19} />
              </button>
            </div>

            {isAdmin && (
              <div className="poll-type-toggle">
                <button
                  type="button"
                  className={formType === "Notice" ? "active" : ""}
                  onClick={() => setFormType("Notice")}
                >
                  <Megaphone size={14} /> Official Notice
                </button>
                <button
                  type="button"
                  className={formType === "Poll" ? "active" : ""}
                  onClick={() => {
                    setFormType("Poll");
                    if (pollOptions.length < 2) setPollOptions(["", ""]);
                  }}
                >
                  <Vote size={14} /> Community Poll
                </button>
                <button
                  type="button"
                  className={formType === "Suggestion" ? "active" : ""}
                  onClick={() => setFormType("Suggestion")}
                >
                  💡 Suggestion
                </button>
              </div>
            )}

            <label>
              {formType === "Poll" ? "Poll Question / Topic" : "Title"}
              <input
                required
                name="title"
                placeholder={formType === "Poll" ? "e.g. Which date works best for the Annual Gathering?" : "e.g. Water pipeline maintenance"}
              />
            </label>

            <div className="notice-form-grid">
              <label>
                Category
                <select name="category" defaultValue="Community">
                  <option>Community</option>
                  <option>Maintenance</option>
                  <option>Security</option>
                  <option>Facilities</option>
                  <option>Payments</option>
                </select>
              </label>
              <label>
                Audience
                <select name="audience" defaultValue="All Residents">
                  <option>All Residents</option>
                  <option>All Owners</option>
                  <option>Tenants</option>
                </select>
              </label>
            </div>

            <label>
              {formType === "Poll" ? "Poll Description / Context" : "Message"}
              <textarea
                required
                name="body"
                placeholder={
                  formType === "Poll"
                    ? "Explain why the society is conducting this vote and any important details..."
                    : isAdmin
                    ? "Write the official announcement..."
                    : "Share your suggestion with the society management..."
                }
              />
            </label>

            {/* Dynamic Poll Choices */}
            {formType === "Poll" && (
              <div className="poll-form-options">
                <label>Poll Choices (at least 2)</label>
                {pollOptions.map((opt, idx) => (
                  <div key={idx} className="poll-input-row">
                    <span className="poll-input-num">{idx + 1}</span>
                    <input
                      required
                      placeholder={`Choice ${idx + 1} (e.g. ${idx === 0 ? "Saturday Evening" : idx === 1 ? "Sunday Morning" : "Weekday after 7 PM"})`}
                      value={opt}
                      onChange={(e) => {
                        const copy = [...pollOptions];
                        copy[idx] = e.target.value;
                        setPollOptions(copy);
                      }}
                    />
                    {pollOptions.length > 2 && (
                      <button
                        type="button"
                        className="poll-remove-btn"
                        onClick={() => setPollOptions(pollOptions.filter((_, i) => i !== idx))}
                        title="Remove option"
                      >
                        <Trash2 size={14} />
                      </button>
                    )}
                  </div>
                ))}
                {pollOptions.length < 6 && (
                  <button
                    type="button"
                    className="poll-add-btn"
                    onClick={() => setPollOptions([...pollOptions, ""])}
                  >
                    <Plus size={14} /> Add Another Choice
                  </button>
                )}

                <label style={{ marginTop: 12 }}>
                  Voting Deadline (Optional)
                  <div className="poll-deadline-presets">
                    <button
                      type="button"
                      onClick={() => setPollDeadline(toLocalDateTimeInput(Date.now() + 24 * 3600_000))}
                    >
                      +24 Hours
                    </button>
                    <button
                      type="button"
                      onClick={() => setPollDeadline(toLocalDateTimeInput(Date.now() + 3 * 24 * 3600_000))}
                    >
                      +3 Days
                    </button>
                    <button
                      type="button"
                      onClick={() => setPollDeadline(toLocalDateTimeInput(Date.now() + 7 * 24 * 3600_000))}
                    >
                      +1 Week
                    </button>
                    {pollDeadline && (
                      <button
                        type="button"
                        onClick={() => setPollDeadline("")}
                      >
                        No Deadline
                      </button>
                    )}
                  </div>
                  <input
                    type="datetime-local"
                    name="pollDeadline"
                    value={pollDeadline}
                    min={toLocalDateTimeInput(Date.now() + 60_000)}
                    onChange={(e) => setPollDeadline(e.target.value)}
                  />
                </label>
              </div>
            )}

            {isAdmin && (
              <label className="pin-check">
                <input type="checkbox" name="pinned" /> Pin this to the top of Notice Board
              </label>
            )}

            <footer>
              <button type="button" onClick={() => setShowForm(false)}>
                Cancel
              </button>
              <button className="notice-primary">
                {formType === "Poll" ? "Publish Community Poll" : isAdmin ? "Publish Notice" : "Submit Suggestion"}
              </button>
            </footer>
          </form>
        </div>
      )}

      {/* In-app Delete Confirmation Modal - Centered on main screen */}
      {confirmDeleteNotice && (
        <div className="notice-modal-backdrop" onClick={() => setConfirmDeleteNotice(null)}>
          <div
            className="notice-modal"
            onClick={(e) => e.stopPropagation()}
            style={{ width: "min(450px, calc(100vw - 32px))", padding: "22px" }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 12 }}>
              <div style={{ width: 40, height: 40, borderRadius: 10, background: "#450a0a", color: "#f87171", display: "grid", placeItems: "center" }}>
                <Trash2 size={20} />
              </div>
              <div>
                <h2 style={{ fontSize: 17, margin: 0, color: "#fca5a5" }}>
                  Delete {confirmDeleteNotice.type === "Poll" ? "Poll" : confirmDeleteNotice.type === "Suggestion" ? "Suggestion" : "Notice"}?
                </h2>
                <small style={{ color: "#94a3b8" }}>This action cannot be undone.</small>
              </div>
            </div>
            <p style={{ color: "#cbd5e1", fontSize: 13, lineHeight: 1.5, margin: "12px 0 18px" }}>
              Are you sure you want to delete:
              <br />
              <b style={{ color: "#f1f5f9", display: "block", marginTop: 4 }}>
                "{confirmDeleteNotice.title}"
              </b>
            </p>
            <div style={{ display: "flex", justifyContent: "flex-end", gap: 10 }}>
              <button
                type="button"
                onClick={() => setConfirmDeleteNotice(null)}
                style={{
                  padding: "9px 16px",
                  borderRadius: 8,
                  border: "1px solid #305077",
                  background: "#132841",
                  color: "#9bc9ff",
                  fontSize: 12,
                  cursor: "pointer",
                }}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={executeDeleteNotice}
                style={{
                  padding: "9px 18px",
                  borderRadius: 8,
                  border: "none",
                  background: "#dc2626",
                  color: "#fff",
                  fontWeight: 600,
                  fontSize: 12,
                  cursor: "pointer",
                }}
              >
                Yes, Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function NStat({ icon, value, label, color }) {
  return (
    <div className="notice-stat">
      <span className={color}>{icon}</span>
      <div>
        <strong>{value}</strong>
        <p>{label}</p>
      </div>
    </div>
  );
}

export default Notices;
