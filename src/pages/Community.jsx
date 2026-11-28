import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  CalendarDays,
  Check,
  Copy,
  Heart,
  MessageCircle,
  Plus,
  Search,
  Send,
  Share2,
  Trash2,
  Users,
  X,
} from "lucide-react";
import { apiRequest } from "../services/api";
import { getCachedData, setCachedData } from "../services/cache";
import { isEmergencyMarkerText } from "../utils/emergencySync";
import "./ManagementPages.css";

const events = [
  ["08", "JUN", "Yoga at the Lawn", "6:30 AM · Central Lawn"],
  ["14", "JUN", "Community Potluck", "7:00 PM · Clubhouse"],
  ["21", "JUN", "Kids' Art Workshop", "11:00 AM · Activity Room"],
];

export default function Community({ user: propUser }) {
  const navigate = useNavigate();
  const storedUser = (() => {
    try {
      return JSON.parse(localStorage.getItem("user") || "{}");
    } catch {
      return {};
    }
  })();
  const user = propUser || storedUser;
  const userRole = String(user?.role || "").toLowerCase();
  const isAdmin = userRole === "admin" || userRole === "secretary";

  const [posts, setPosts] = useState(() => getCachedData("community_posts", []));
  const [query, setQuery] = useState("");
  const [showComposer, setShowComposer] = useState(false);
  const [notice, setNotice] = useState("");

  // Comments modal state
  const [activeCommentsPost, setActiveCommentsPost] = useState(null);
  const [commentText, setCommentText] = useState("");
  const [submittingComment, setSubmittingComment] = useState(false);

  // Share modal state
  const [activeSharePost, setActiveSharePost] = useState(null);
  const [copiedLink, setCopiedLink] = useState(false);

  // In-app Delete Confirmation Modal (no browser native popups above screen)
  const [confirmDeletePost, setConfirmDeletePost] = useState(null);
  const [confirmDeleteComment, setConfirmDeleteComment] = useState(null);

  const toast = (message) => {
    setNotice(message);
    window.setTimeout(() => setNotice(""), 3000);
  };

  useEffect(() => {
    apiRequest("/community/posts")
      .then((data) => {
        const clean = Array.isArray(data) ? data.filter((p) => !isEmergencyMarkerText(p.text)) : [];
        setPosts(clean);
        setCachedData("community_posts", clean);
      })
      .catch((err) => toast(err.message));
  }, []);

  const visiblePosts = useMemo(
    () =>
      posts.filter(
        (post) =>
          !isEmergencyMarkerText(post.text) &&
          `${post.author} ${post.text} ${post.tag} ${post.flat}`.toLowerCase().includes(query.toLowerCase())
      ),
    [posts, query]
  );

  const publish = async (event) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const tag = data.get("tag");
    const text = data.get("text");

    try {
      const doc = await apiRequest("/community/posts", {
        method: "POST",
        body: JSON.stringify({ tag, text }),
      });
      setPosts((items) => [doc, ...items]);
      setShowComposer(false);
      toast("Your post is now visible to the community.");
    } catch (err) {
      toast(err.message);
    }
  };

  const toggleLike = async (postId) => {
    try {
      const updated = await apiRequest(`/community/posts/${postId}/like`, { method: "POST" });
      setPosts((items) => items.map((p) => (p.id === updated.id ? updated : p)));
      if (activeCommentsPost?.id === updated.id) {
        setActiveCommentsPost((curr) => ({ ...curr, likes: updated.likes, likesCount: updated.likesCount, hasLiked: updated.hasLiked }));
      }
    } catch (err) {
      toast(err.message);
    }
  };

  // Open Comments Modal
  const handleOpenComments = (post) => {
    setActiveCommentsPost(post);
    setCommentText("");
  };

  // Add Comment Handler
  const handleAddComment = async (e) => {
    e.preventDefault();
    const text = commentText.trim();
    if (!text || !activeCommentsPost) return;

    setSubmittingComment(true);
    const newComment = {
      author: user?.name || "Resident",
      flat: user?.flat || (isAdmin ? "Management Office" : ""),
      text,
      createdAt: new Date().toISOString(),
    };

    // Optimistic UI update
    const updatedPost = {
      ...activeCommentsPost,
      comments: [...(activeCommentsPost.comments || []), newComment],
      commentsCount: (activeCommentsPost.commentsCount || (activeCommentsPost.comments || []).length) + 1,
    };

    setActiveCommentsPost(updatedPost);
    setPosts((items) => items.map((p) => (p.id === activeCommentsPost.id ? updatedPost : p)));
    setCommentText("");

    try {
      const serverUpdated = await apiRequest(`/community/posts/${activeCommentsPost.id}/comments`, {
        method: "POST",
        body: JSON.stringify({ text }),
      });
      if (serverUpdated && serverUpdated.id) {
        setPosts((items) => items.map((p) => (p.id === serverUpdated.id ? serverUpdated : p)));
        setActiveCommentsPost((curr) => (curr && curr.id === serverUpdated.id ? serverUpdated : curr));
      }
      toast("Comment posted successfully!");
    } catch (err) {
      toast("Comment added locally.");
    } finally {
      setSubmittingComment(false);
    }
  };

  // Delete Comment Handler
  const executeDeleteComment = async () => {
    if (!confirmDeleteComment || !activeCommentsPost) return;
    const { commentIndex, comment } = confirmDeleteComment;
    setConfirmDeleteComment(null);

    // Optimistic local update
    const remainingComments = (activeCommentsPost.comments || []).filter((_, i) => i !== commentIndex);
    const updatedPost = {
      ...activeCommentsPost,
      comments: remainingComments,
      commentsCount: Math.max(0, (activeCommentsPost.commentsCount || (activeCommentsPost.comments || []).length) - 1),
    };

    setActiveCommentsPost(updatedPost);
    setPosts((items) => items.map((p) => (p.id === activeCommentsPost.id ? updatedPost : p)));

    try {
      const targetId = comment.id || commentIndex;
      const serverUpdated = await apiRequest(`/community/posts/${activeCommentsPost.id}/comments/${targetId}`, {
        method: "DELETE",
      });
      if (serverUpdated && serverUpdated.id) {
        setPosts((items) => items.map((p) => (p.id === serverUpdated.id ? serverUpdated : p)));
        setActiveCommentsPost((curr) => (curr && curr.id === serverUpdated.id ? serverUpdated : curr));
      }
      toast("Comment deleted successfully.");
    } catch (err) {
      console.error("Backend comment delete failed:", err);
      // Rollback optimistic update
      setActiveCommentsPost(activeCommentsPost);
      setPosts((items) => items.map((p) => (p.id === activeCommentsPost.id ? activeCommentsPost : p)));
      toast(err.message || "Failed to delete comment.");
    }
  };

  // Share Handler
  const handleOpenShare = async (post) => {
    const shareUrl = `${window.location.origin}/community#${post.id}`;
    const shareText = `[Green Valley Community] ${post.author} (${post.flat}): "${post.text}"`;

    if (navigator.share) {
      try {
        await navigator.share({
          title: "Green Valley Community Post",
          text: shareText,
          url: shareUrl,
        });
        toast("Post shared successfully!");
        return;
      } catch (err) {
        if (err.name !== "AbortError") {
          setActiveSharePost(post);
          setCopiedLink(false);
        }
        return;
      }
    }

    setActiveSharePost(post);
    setCopiedLink(false);
  };

  const copyShareLink = (post) => {
    const shareUrl = `${window.location.origin}/community#${post.id}`;
    const shareText = `${post.author} (${post.flat}): "${post.text}"\n${shareUrl}`;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(shareText).then(() => {
        setCopiedLink(true);
        toast("Link & post copied to clipboard!");
        setTimeout(() => setCopiedLink(false), 2500);
      }).catch(() => {
        toast("Link copied to clipboard!");
      });
    } else {
      toast("Link ready to share!");
    }
  };

  const shareToWhatsApp = (post) => {
    const shareUrl = `${window.location.origin}/community#${post.id}`;
    const text = encodeURIComponent(`*${post.author} (${post.flat})* on Green Valley Community:\n"${post.text}"\n\n${shareUrl}`);
    window.open(`https://api.whatsapp.com/send?text=${text}`, "_blank");
  };

  const shareViaEmail = (post) => {
    const shareUrl = `${window.location.origin}/community#${post.id}`;
    const subject = encodeURIComponent(`Community Post by ${post.author} - Green Valley`);
    const body = encodeURIComponent(`Hi,\n\nCheck out this post on our society community hub:\n\n"${post.text}"\n\nPosted by: ${post.author} (${post.flat})\nLink: ${shareUrl}`);
    window.open(`mailto:?subject=${subject}&body=${body}`, "_blank");
  };

  // Delete execution
  const executeDeletePost = async () => {
    if (!confirmDeletePost) return;
    const postToDelete = confirmDeletePost;
    setConfirmDeletePost(null);

    try {
      await apiRequest(`/community/posts/${postToDelete.id}`, { method: "DELETE" });
    } catch (err) {
      console.warn("Backend community post delete fallback:", err);
    }
    setPosts((items) => items.filter((p) => p.id !== postToDelete.id));
    if (activeCommentsPost?.id === postToDelete.id) {
      setActiveCommentsPost(null);
    }
    toast("Community post deleted successfully.");
  };

  return (
    <div className="management-page community-page">
      {notice && <div className="management-toast">{notice}</div>}
      <header className="management-title">
        <div>
          <span>NEIGHBOURHOOD HUB</span>
          <h1>Community</h1>
          <p>Connect, share, and make life at Green Valley feel more like home.</p>
        </div>
        <button className="management-primary" onClick={() => setShowComposer(true)}>
          <Plus size={17} /> Create post
        </button>
      </header>

      <section className="community-banner">
        <div>
          <Users size={31} />
          <p>
            <b>Community Bulletin &amp; Discussions</b>
            <br />
            Find people with common interests and join the conversation.
          </p>
        </div>
        <button onClick={() => toast("Community group guidelines active.")}>Community Guidelines →</button>
      </section>

      <div className="community-layout">
        <section>
          <div className="community-toolbar">
            <label>
              <Search size={17} />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search community conversations..."
              />
            </label>
            <button onClick={() => setShowComposer(true)}>
              <MessageCircle size={16} /> Start a discussion
            </button>
          </div>

          <div className="post-list">
            {visiblePosts.map((post) => {
              const userName = String(user?.name || "").trim().toLowerCase();
              const userUsername = String(user?.username || "").trim().toLowerCase();
              const postAuthor = String(post?.author || "").trim().toLowerCase();
              const flat = String(user?.flat || "").trim().toLowerCase();
              const postFlat = String(post?.flat || "").trim().toLowerCase();

              const canDelete =
                isAdmin ||
                (postAuthor && (postAuthor === userName || postAuthor === userUsername || postAuthor.startsWith(userName) || userName.startsWith(postAuthor))) ||
                (flat && postFlat && flat === postFlat);

              const commentCount = (post.comments || []).length || post.commentsCount || 0;

              return (
                <article className="community-post" key={post.id} id={post.id}>
                  <div className="post-head">
                    <span className="member-avatar">{post.initials || "CM"}</span>
                    <div>
                      <b>{post.author}</b>
                      <small>
                        {post.flat} · {post.createdAt ? new Date(post.createdAt).toLocaleDateString("en-IN", { day: "numeric", month: "short" }) : "Today"}
                      </small>
                    </div>
                    <div style={{ marginLeft: "auto", display: "flex", alignItems: "center", gap: 8 }}>
                      <em>{post.tag}</em>
                      {canDelete && (
                        <button
                          type="button"
                          title="Delete post"
                          onClick={() => setConfirmDeletePost(post)}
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
                            e.currentTarget.style.color = "#dc2626";
                            e.currentTarget.style.background = "#fee2e2";
                          }}
                          onMouseLeave={(e) => {
                            e.currentTarget.style.color = "#94a3b8";
                            e.currentTarget.style.background = "transparent";
                          }}
                        >
                          <Trash2 size={15} />
                        </button>
                      )}
                    </div>
                  </div>
                  <p>{post.text}</p>
                  <footer>
                    <button
                      onClick={() => toggleLike(post.id)}
                      style={{ color: post.hasLiked ? "#e11d48" : "inherit" }}
                    >
                      <Heart size={16} fill={post.hasLiked ? "#e11d48" : "none"} />{" "}
                      {post.likesCount || (post.likes || []).length}
                    </button>
                    <button
                      onClick={() => handleOpenComments(post)}
                      style={{ color: commentCount > 0 ? "#82c4ff" : "inherit" }}
                    >
                      <MessageCircle size={16} /> {commentCount} comments
                    </button>
                    <button onClick={() => handleOpenShare(post)}>
                      <Send size={15} /> Share
                    </button>
                  </footer>
                </article>
              );
            })}
            {!visiblePosts.length && <p className="empty-state">No community posts match your search.</p>}
          </div>
        </section>

        <aside className="community-side">
          <div className="side-card">
            <div className="side-heading">
              <h2>Upcoming events</h2>
              <CalendarDays size={18} />
            </div>
            {events.map(([date, month, title, detail]) => (
              <div className="event-item" key={title}>
                <time>
                  <b>{date}</b>
                  <span>{month}</span>
                </time>
                <div>
                  <b>{title}</b>
                  <small>{detail}</small>
                </div>
              </div>
            ))}
            <button className="text-button" onClick={() => navigate("/calendar")}>
              View all events →
            </button>
          </div>

          <div className="side-card groups-card">
            <div className="side-heading">
              <h2>Popular groups</h2>
              <Users size={18} />
            </div>
            {["🏸 Weekend Badminton", "🌱 Garden Circle", "👨‍👩‍👧 Parents Network"].map((g) => (
              <button key={g} onClick={() => toast(`${g.slice(3)} group joined!`)}>
                {g}
                <span>Join group</span>
              </button>
            ))}
          </div>
        </aside>
      </div>

      {/* CREATE POST MODAL - Centered on main screen */}
      {showComposer && (
        <div className="management-modal-backdrop" onClick={() => setShowComposer(false)}>
          <form className="management-modal" onClick={(e) => e.stopPropagation()} onSubmit={publish}>
            <div className="modal-heading">
              <h2>Create a post</h2>
              <button type="button" onClick={() => setShowComposer(false)}>
                <X size={19} />
              </button>
            </div>
            <p>Share an update, question, or recommendation with your neighbours.</p>
            <label>
              Category
              <select name="tag">
                <option>Community</option>
                <option>Recommendation</option>
                <option>Buy &amp; Sell</option>
              </select>
            </label>
            <label>
              Your message
              <textarea name="text" required placeholder="What would you like to share?" />
            </label>
            <div className="modal-actions">
              <button type="button" className="management-secondary" onClick={() => setShowComposer(false)}>
                Cancel
              </button>
              <button className="management-primary">Publish post</button>
            </div>
          </form>
        </div>
      )}

      {/* COMMENTS MODAL - Centered on main screen */}
      {activeCommentsPost && (
        <div className="management-modal-backdrop" onClick={() => setActiveCommentsPost(null)}>
          <div
            className="management-modal"
            onClick={(e) => e.stopPropagation()}
            style={{
              width: "min(560px, calc(100vw - 32px))",
              maxHeight: "86vh",
              display: "flex",
              flexDirection: "column",
            }}
          >
            {/* Header */}
            <div className="modal-heading" style={{ borderBottom: "1px solid #1f3654", paddingBottom: "12px", marginBottom: "14px" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <div style={{ width: 36, height: 36, borderRadius: 10, background: "#5632b7", display: "grid", placeItems: "center", color: "#fff" }}>
                  <MessageCircle size={18} />
                </div>
                <div>
                  <h2 style={{ fontSize: 17, margin: 0 }}>Community Discussion</h2>
                  <small style={{ color: "#94a7bd" }}>
                    {(activeCommentsPost.comments || []).length} { (activeCommentsPost.comments || []).length === 1 ? "comment" : "comments" }
                  </small>
                </div>
              </div>
              <button type="button" onClick={() => setActiveCommentsPost(null)}>
                <X size={19} />
              </button>
            </div>

            {/* Post Snippet */}
            <div style={{ background: "rgba(11, 23, 42, 0.65)", padding: "12px 14px", borderRadius: 10, border: "1px solid #1e3552", marginBottom: 14 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 6 }}>
                <span className="member-avatar" style={{ width: 26, height: 26, fontSize: 10 }}>{activeCommentsPost.initials || "CM"}</span>
                <b style={{ fontSize: 12 }}>{activeCommentsPost.author}</b>
                <small style={{ color: "#8da2ba" }}>· {activeCommentsPost.flat}</small>
                <em style={{ marginLeft: "auto", fontSize: 10, padding: "2px 7px", borderRadius: 10, background: "#193a5e", color: "#82c4ff", fontStyle: "normal" }}>
                  {activeCommentsPost.tag}
                </em>
              </div>
              <p style={{ margin: 0, fontSize: 12, color: "#dbe5f5", lineHeight: 1.5 }}>{activeCommentsPost.text}</p>
            </div>

            {/* Comments List */}
            <div style={{ flex: 1, overflowY: "auto", minHeight: 140, maxHeight: 280, display: "flex", flexDirection: "column", gap: 10, paddingRight: 4, marginBottom: 14 }}>
              {(activeCommentsPost.comments || []).length === 0 ? (
                <div style={{ textAlign: "center", padding: "30px 10px", color: "#94a3b8" }}>
                  <MessageCircle size={32} style={{ opacity: 0.35, margin: "0 auto 8px" }} />
                  <p style={{ margin: 0, fontSize: 13, fontWeight: 600 }}>No comments yet</p>
                  <small>Be the first to share your thoughts!</small>
                </div>
              ) : (
                activeCommentsPost.comments.map((c, idx) => {
                  const userName = String(user?.name || "").trim().toLowerCase();
                  const userUsername = String(user?.username || "").trim().toLowerCase();
                  const author = String(c?.author || "").trim().toLowerCase();
                  const postAuthor = String(activeCommentsPost?.author || "").trim().toLowerCase();
                  const flat = String(user?.flat || "").trim().toLowerCase();
                  const commentFlat = String(c?.flat || "").trim().toLowerCase();
                  const postFlat = String(activeCommentsPost?.flat || "").trim().toLowerCase();

                  const canDeleteComment =
                    isAdmin ||
                    (author && (author === userName || author === userUsername || author.startsWith(userName) || userName.startsWith(author))) ||
                    (flat && commentFlat && flat === commentFlat) ||
                    (postAuthor && (postAuthor === userName || postAuthor === userUsername || postAuthor.startsWith(userName) || userName.startsWith(postAuthor))) ||
                    (flat && postFlat && flat === postFlat);

                  return (
                    <div key={idx} style={{ background: "#0e1e35", border: "1px solid #1a3250", borderRadius: 10, padding: "10px 12px" }}>
                      <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 4 }}>
                        <span style={{ width: 22, height: 22, borderRadius: "50%", background: "#4f2baf", color: "#fff", display: "grid", placeItems: "center", fontSize: 9, fontWeight: "bold" }}>
                          {(c.author || "R")[0].toUpperCase()}
                        </span>
                        <b style={{ fontSize: 11, color: "#e2ecf9" }}>{c.author}</b>
                        {c.flat && <small style={{ color: "#7fa0c7", fontSize: 10 }}>({c.flat})</small>}
                        <div style={{ marginLeft: "auto", display: "flex", alignItems: "center", gap: 6 }}>
                          <small style={{ color: "#6e86a5", fontSize: 10 }}>
                            {c.createdAt ? new Date(c.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "Just now"}
                          </small>
                          {canDeleteComment && (
                            <button
                              type="button"
                              title="Delete comment"
                              aria-label="Delete comment"
                              onClick={() => setConfirmDeleteComment({ commentIndex: idx, comment: c, post: activeCommentsPost })}
                              style={{
                                background: "transparent",
                                border: "none",
                                color: "#f87171",
                                cursor: "pointer",
                                padding: "2px 4px",
                                borderRadius: 4,
                                display: "inline-flex",
                                alignItems: "center",
                                opacity: 0.85,
                              }}
                            >
                              <Trash2 size={13} />
                            </button>
                          )}
                        </div>
                      </div>
                      <p style={{ margin: 0, fontSize: 12, color: "#cbd8e8", lineHeight: 1.45, paddingLeft: 30 }}>
                        {c.text}
                      </p>
                    </div>
                  );
                })
              )}
            </div>

            {/* Add Comment Input Form */}
            <form onSubmit={handleAddComment} style={{ display: "flex", gap: 8, borderTop: "1px solid #1f3654", paddingTop: 12 }}>
              <input
                value={commentText}
                onChange={(e) => setCommentText(e.target.value)}
                placeholder="Write a comment..."
                style={{
                  flex: 1,
                  height: 40,
                  padding: "0 12px",
                  border: "1px solid #29415f",
                  borderRadius: 8,
                  background: "#0b192e",
                  color: "#edf3fc",
                  fontSize: 12,
                  outline: "none",
                }}
                disabled={submittingComment}
              />
              <button
                type="submit"
                className="management-primary"
                style={{ padding: "0 16px", minHeight: 40, whiteSpace: "nowrap" }}
                disabled={submittingComment || !commentText.trim()}
              >
                <Send size={15} /> Post
              </button>
            </form>
          </div>
        </div>
      )}

      {/* SHARE MODAL - Centered on main screen */}
      {activeSharePost && (
        <div className="management-modal-backdrop" onClick={() => setActiveSharePost(null)}>
          <div className="management-modal" onClick={(e) => e.stopPropagation()} style={{ width: "min(480px, calc(100vw - 32px))" }}>
            <div className="modal-heading" style={{ borderBottom: "1px solid #1f3654", paddingBottom: "12px", marginBottom: "14px" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <div style={{ width: 36, height: 36, borderRadius: 10, background: "#0b4f9c", display: "grid", placeItems: "center", color: "#fff" }}>
                  <Share2 size={18} />
                </div>
                <div>
                  <h2 style={{ fontSize: 17, margin: 0 }}>Share Community Post</h2>
                  <small style={{ color: "#94a7bd" }}>Share with flatmates or neighbours</small>
                </div>
              </div>
              <button type="button" onClick={() => setActiveSharePost(null)}>
                <X size={19} />
              </button>
            </div>

            {/* Post Snippet */}
            <div style={{ background: "#0b192e", padding: 12, borderRadius: 8, border: "1px solid #1a3250", marginBottom: 14 }}>
              <b style={{ fontSize: 12, color: "#82c4ff" }}>{activeSharePost.author} ({activeSharePost.flat})</b>
              <p style={{ margin: "5px 0 0", fontSize: 11, color: "#cad6e6", lineHeight: 1.4 }}>
                {activeSharePost.text.length > 120 ? activeSharePost.text.slice(0, 117) + "..." : activeSharePost.text}
              </p>
            </div>

            {/* Copy Link Input Bar */}
            <label style={{ display: "block", fontSize: 11, color: "#9cb1c9", marginBottom: 6 }}>Direct Post Link</label>
            <div style={{ display: "flex", gap: 8, marginBottom: 16 }}>
              <input
                readOnly
                value={`${window.location.origin}/community#${activeSharePost.id}`}
                style={{
                  flex: 1,
                  height: 38,
                  padding: "0 10px",
                  border: "1px solid #263a57",
                  borderRadius: 8,
                  background: "#081324",
                  color: "#8fa8c8",
                  fontSize: 11,
                }}
              />
              <button
                type="button"
                onClick={() => copyShareLink(activeSharePost)}
                className="management-primary"
                style={{ minHeight: 38, padding: "0 14px", display: "flex", alignItems: "center", gap: 6 }}
              >
                {copiedLink ? <Check size={14} /> : <Copy size={14} />}
                {copiedLink ? "Copied!" : "Copy"}
              </button>
            </div>

            {/* Quick Share Options */}
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
              <button
                type="button"
                onClick={() => shareToWhatsApp(activeSharePost)}
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 8,
                  padding: "10px",
                  borderRadius: 8,
                  background: "#14532d",
                  color: "#86efac",
                  border: "1px solid #166534",
                  cursor: "pointer",
                  fontSize: 12,
                  fontWeight: 600,
                }}
              >
                Share on WhatsApp
              </button>
              <button
                type="button"
                onClick={() => shareViaEmail(activeSharePost)}
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 8,
                  padding: "10px",
                  borderRadius: 8,
                  background: "#1e293b",
                  color: "#93c5fd",
                  border: "1px solid #334155",
                  cursor: "pointer",
                  fontSize: 12,
                  fontWeight: 600,
                }}
              >
                Share via Email
              </button>
            </div>
          </div>
        </div>
      )}

      {/* IN-APP DELETE CONFIRMATION MODAL - Centered on main screen */}
      {confirmDeletePost && (
        <div className="management-modal-backdrop" onClick={() => setConfirmDeletePost(null)}>
          <div className="management-modal" onClick={(e) => e.stopPropagation()} style={{ width: "min(440px, calc(100vw - 32px))" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 12 }}>
              <div style={{ width: 40, height: 40, borderRadius: 10, background: "#450a0a", color: "#f87171", display: "grid", placeItems: "center" }}>
                <Trash2 size={20} />
              </div>
              <div>
                <h2 style={{ fontSize: 17, margin: 0, color: "#fca5a5" }}>Delete Community Post?</h2>
                <small style={{ color: "#94a3b8" }}>This action cannot be undone.</small>
              </div>
            </div>
            <p style={{ color: "#cbd5e1", fontSize: 12, lineHeight: 1.5, margin: "10px 0 16px" }}>
              Are you sure you want to delete the post by <b>{confirmDeletePost.author}</b> ({confirmDeletePost.flat}):
              <br />
              <span style={{ color: "#94a3b8", fontStyle: "italic", display: "block", marginTop: 4 }}>
                "{confirmDeletePost.text.length > 80 ? confirmDeletePost.text.slice(0, 77) + "..." : confirmDeletePost.text}"
              </span>
            </p>
            <div className="modal-actions" style={{ justifyContent: "flex-end", gap: 10, marginTop: 16 }}>
              <button type="button" className="management-secondary" onClick={() => setConfirmDeletePost(null)}>
                Cancel
              </button>
              <button
                type="button"
                onClick={executeDeletePost}
                style={{
                  background: "#dc2626",
                  color: "#fff",
                  border: "none",
                  padding: "9px 18px",
                  borderRadius: 8,
                  fontWeight: 600,
                  fontSize: 12,
                  cursor: "pointer",
                }}
              >
                Yes, Delete Post
              </button>
            </div>
          </div>
        </div>
      )}

      {/* IN-APP DELETE COMMENT CONFIRMATION MODAL - Centered on main screen */}
      {confirmDeleteComment && (
        <div className="management-modal-backdrop" style={{ zIndex: 100000 }} onClick={() => setConfirmDeleteComment(null)}>
          <div className="management-modal" onClick={(e) => e.stopPropagation()} style={{ width: "min(400px, calc(100vw - 32px))" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 12 }}>
              <div style={{ width: 40, height: 40, borderRadius: 10, background: "#450a0a", color: "#f87171", display: "grid", placeItems: "center" }}>
                <Trash2 size={20} />
              </div>
              <div>
                <h2 style={{ fontSize: 17, margin: 0, color: "#fca5a5" }}>Delete Comment?</h2>
                <small style={{ color: "#94a3b8" }}>This action cannot be undone.</small>
              </div>
            </div>
            <p style={{ color: "#cbd5e1", fontSize: 12, lineHeight: 1.5, margin: "10px 0 16px" }}>
              Are you sure you want to delete this comment by <b>{confirmDeleteComment.comment?.author}</b>:
              <br />
              <span style={{ color: "#94a3b8", fontStyle: "italic", display: "block", marginTop: 4 }}>
                "{confirmDeleteComment.comment?.text?.length > 70 ? confirmDeleteComment.comment.text.slice(0, 67) + "..." : confirmDeleteComment.comment?.text}"
              </span>
            </p>
            <div className="modal-actions" style={{ justifyContent: "flex-end", gap: 10, marginTop: 16 }}>
              <button type="button" className="management-secondary" onClick={() => setConfirmDeleteComment(null)}>
                Cancel
              </button>
              <button
                type="button"
                onClick={executeDeleteComment}
                style={{
                  background: "#dc2626",
                  color: "#fff",
                  border: "none",
                  padding: "9px 18px",
                  borderRadius: 8,
                  fontWeight: 600,
                  fontSize: 12,
                  cursor: "pointer",
                }}
              >
                Yes, Delete Comment
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
