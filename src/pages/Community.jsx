import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { CalendarDays, Heart, MessageCircle, Plus, Search, Send, Users, X } from "lucide-react";
import { apiRequest } from "../services/api";
import "./ManagementPages.css";

const events = [
  ["08", "JUN", "Yoga at the Lawn", "6:30 AM · Central Lawn"],
  ["14", "JUN", "Community Potluck", "7:00 PM · Clubhouse"],
  ["21", "JUN", "Kids' Art Workshop", "11:00 AM · Activity Room"],
];

export default function Community() {
  const navigate = useNavigate();
  const [posts, setPosts] = useState([]);
  const [query, setQuery] = useState("");
  const [showComposer, setShowComposer] = useState(false);
  const [notice, setNotice] = useState("");

  const toast = (message) => {
    setNotice(message);
    window.setTimeout(() => setNotice(""), 2800);
  };

  useEffect(() => {
    apiRequest("/community/posts")
      .then(setPosts)
      .catch((err) => toast(err.message));
  }, []);

  const visiblePosts = useMemo(
    () =>
      posts.filter((post) =>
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
    } catch (err) {
      toast(err.message);
    }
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
            {visiblePosts.map((post) => (
              <article className="community-post" key={post.id}>
                <div className="post-head">
                  <span className="member-avatar">{post.initials || "CM"}</span>
                  <div>
                    <b>{post.author}</b>
                    <small>
                      {post.flat} · {post.createdAt ? new Date(post.createdAt).toLocaleDateString("en-IN", { day: "numeric", month: "short" }) : "Today"}
                    </small>
                  </div>
                  <em>{post.tag}</em>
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
                  <button onClick={() => toast("Comments feature is ready.")}>
                    <MessageCircle size={16} /> {post.commentsCount || (post.comments || []).length} comments
                  </button>
                  <button onClick={() => toast("Post link copied.")}>
                    <Send size={15} /> Share
                  </button>
                </footer>
              </article>
            ))}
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
    </div>
  );
}
