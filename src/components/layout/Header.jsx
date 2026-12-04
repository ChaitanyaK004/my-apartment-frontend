import {
  AlertTriangle,
  Bell,
  Building2,
  Check,
  CheckCheck,
  ChevronDown,
  ChevronUp,
  User,
  UserCircle,
  LogOut,
  Menu,
  X,
} from "lucide-react";

import { NavLink, useNavigate } from "react-router-dom";
import { useEffect, useRef, useState } from "react";
import { TYPE_STYLE, useNotifications } from "../../context/notifications";
import { fmtDateTime, timeAgo } from "../../utils/image";
import { canOpen } from "../../config/access";
import ApartmentLogo from "../common/ApartmentLogo";

function Header({ isMobileNavOpen, onMobileNavToggle, user, onLogout }) {
  const [showMenu, setShowMenu] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const notificationPopoverRef = useRef(null);
  const notificationButtonRef = useRef(null);
  const profileMenuRef = useRef(null);
  const navigate = useNavigate();
  // Real notifications from the backend (see context/NotificationsProvider.jsx)
  const { items, unread: unreadNotifications, markRead, markAllRead, loading, error, toast, dismissToast, triggerSos } = useNotifications();
  const isAdmin = user?.role === "Admin" || user?.role?.toLowerCase() === "admin";
  const isGuard = user?.role === "Security Guard" || user?.role === "Guard" || user?.role === "guard";
  const previewNotifications = items.slice(0, 8);
  const openNotification = (item) => {
    markRead(item.id);
    setShowNotifications(false);
    if (item.link && canOpen(user?.role, item.link)) {
      navigate(item.link);
    } else {
      navigate("/notifications");
    }
  };

  useEffect(() => {
    if (!showNotifications && !showMenu) return undefined;
    const closeOnOutsidePress = (event) => {
      if (
        showNotifications &&
        !notificationPopoverRef.current?.contains(event.target) &&
        !notificationButtonRef.current?.contains(event.target)
      ) {
        setShowNotifications(false);
      }
      if (showMenu && !profileMenuRef.current?.contains(event.target)) {
        setShowMenu(false);
      }
    };
    const closeOnEscape = (event) => {
      if (event.key === "Escape") {
        setShowNotifications(false);
        setShowMenu(false);
      }
    };
    document.addEventListener("mousedown", closeOnOutsidePress);
    document.addEventListener("touchstart", closeOnOutsidePress, { passive: true });
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("mousedown", closeOnOutsidePress);
      document.removeEventListener("touchstart", closeOnOutsidePress);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [showNotifications, showMenu]);

  return (
    <>
      {/* =========================
          HEADER
      ========================== */}

      <header className="header">

        <div className="header-left">
          <div className="mobile-brand">
            <button
              className="mobile-menu-button"
              aria-label={isMobileNavOpen ? "Close navigation" : "Open navigation"}
              aria-expanded={isMobileNavOpen}
              onClick={onMobileNavToggle}
            >
              {isMobileNavOpen ? <X size={28} /> : <Menu size={28} />}
            </button>
            <div className="mobile-brand-icon">
              <ApartmentLogo size={42} />
            </div>
            <div className="mobile-brand-copy">
              <strong>My</strong>
              <strong>Apartment</strong>
              <small>Better Living. Together.</small>
            </div>
          </div>
        </div>

        {/* TOP TABS */}
        <div className="top-tabs">

          <NavLink
            to="/"
            className={({ isActive }) =>
              isActive ? "tab active" : "tab"
            }
          >
            Overview
          </NavLink>

          <NavLink
            to="/activity"
            className={({ isActive }) =>
              isActive ? "tab active" : "tab"
            }
          >
            Activity
          </NavLink>

          <NavLink
            to="/calendar"
            className={({ isActive }) =>
              isActive ? "tab active" : "tab"
            }
          >
            Calendar
          </NavLink>

          {canOpen(user?.role, "/reports") && (
            <NavLink
              to="/reports"
              className={({ isActive }) =>
                isActive ? "tab active" : "tab"
              }
            >
              Reports
            </NavLink>
          )}

        </div>


        {/* RIGHT SIDE */}
        <div className="header-right">

          {/* NOTIFICATION */}
          <button
            ref={notificationButtonRef}
            className="header-icon notification"
            onClick={() => {
              setShowMenu(false);
              setShowNotifications(open => !open);
            }}
            aria-label="Open notifications"
            aria-expanded={showNotifications}
          >
            <Bell size={20} />
            {unreadNotifications > 0 && <span>{unreadNotifications}</span>}
          </button>

          {showNotifications && <div className="notification-popover" ref={notificationPopoverRef} role="dialog" aria-label="Notifications">
            <div className="notification-popover-head"><h2>Notifications {unreadNotifications > 0 && <em className="ops-count">{unreadNotifications} new</em>}</h2><button onClick={markAllRead} disabled={!unreadNotifications}><CheckCheck size={12}/> Mark all as read</button></div>
            <div className="notification-popover-list">
              {loading && <p className="notification-popover-empty">Loading…</p>}
              {!loading && error && <p className="notification-popover-empty">{error}</p>}
              {!loading && !error && !previewNotifications.length && <p className="notification-popover-empty">You're all caught up. New updates will appear here.</p>}
              {previewNotifications.map(item => {
                const style = TYPE_STYLE[item.type] || TYPE_STYLE.System; const Icon = style.icon;
                return <div className={`notification-popover-item ${item.read ? "" : "unread"}`} key={item.id} role="button" tabIndex={0} onClick={() => openNotification(item)} onKeyDown={e => e.key === "Enter" && openNotification(item)}>
                  <span className={`notification-popover-icon ${style.color}`}><Icon size={18}/></span>
                  <span className="notification-popover-copy"><b>{item.title}</b><small>{item.message}</small><small className="notification-popover-date">{fmtDateTime(item.createdAt)}</small></span>
                  <span className="notification-popover-meta"><time dateTime={item.createdAt} title={fmtDateTime(item.createdAt)}>{timeAgo(item.createdAt)}</time>{item.read ? <Check size={13} aria-label="Read"/> : <button className="notification-mark" title="Mark as read" aria-label="Mark as read" onClick={e => { e.stopPropagation(); markRead(item.id); }}><i/></button>}</span>
                </div>;
              })}
            </div>
            <button className="notification-popover-all" onClick={() => { setShowNotifications(false); navigate("/notifications"); }}>View All Notifications <span>→</span></button>
          </div>}

          {toast && !showNotifications && <div className="notification-toast" role="status" onClick={() => { dismissToast(); openNotification(toast); }}>
            {(() => { const style = TYPE_STYLE[toast.type] || TYPE_STYLE.System; const Icon = style.icon; return <span className={`notification-popover-icon ${style.color}`}><Icon size={17}/></span>; })()}
            <span><b>{toast.title}</b><small>{toast.message}</small></span>
            <button aria-label="Dismiss" onClick={e => { e.stopPropagation(); dismissToast(); }}><X size={14}/></button>
          </div>}


          {/* PROFILE */}
          <div className="profile-menu" ref={profileMenuRef}>

            <button
              className="profile"
              aria-expanded={showMenu}
              aria-haspopup="menu"
              onClick={() => {
                setShowNotifications(false);
                setShowMenu(open => !open);
              }}
            >

              <div className="profile-avatar">
                <User size={22} />
              </div>

              <div className="profile-info">
                <strong>{user?.name || "Resident"}</strong>
                <small>{user?.role === "Resident" ? user?.flat || "Resident" : user?.role}</small>
              </div>

              {showMenu ? (
                <ChevronUp size={17} />
              ) : (
                <ChevronDown size={17} />
              )}

            </button>


            {/* PROFILE DROPDOWN */}
            {showMenu && (
              <div className="profile-dropdown">

                <button
                  className="profile-dropdown-item"
                  onClick={() => {
                    setShowMenu(false);
                    navigate("/profile");
                  }}
                >
                  <UserCircle size={18} />
                  <span>Profile</span>
                </button>

                <button
                  className="profile-dropdown-item logout"
                  onClick={() => {
                    setShowMenu(false);
                    onLogout();
                  }}
                >
                  <LogOut size={18} />
                  <span>Logout</span>
                </button>

              </div>
            )}

          </div>

        </div>

      </header>


      {/* =====================================================
          CSS
      ===================================================== */}

      <style>{`

        /* =====================================================
           PROFILE MENU
        ===================================================== */

        .profile-menu {
          position: relative;
          display: inline-block;
        }


        /* =====================================================
           PROFILE BUTTON
        ===================================================== */

        .profile-menu .profile {
          display: flex;
          align-items: center;
          gap: 9px;

          padding: 5px 7px;

          border: none;
          outline: none;

          border-radius: 10px;

          background: transparent;

          color: white;

          cursor: pointer;

          font-family: inherit;

          transition: background 0.2s ease;
        }

        .profile-menu .profile:hover {
          background: rgba(255, 255, 255, 0.06);
        }


        /* =====================================================
           PROFILE AVATAR
        ===================================================== */

        .profile-menu .profile-avatar {
          width: 40px;
          height: 40px;

          min-width: 40px;

          display: flex;
          align-items: center;
          justify-content: center;

          border-radius: 50%;

          background: linear-gradient(
            135deg,
            #e7b77b,
            #d49a5d
          );

          color: white;

          box-shadow:
            0 4px 12px rgba(0, 0, 0, 0.18);
        }


        /* =====================================================
           PROFILE TEXT
        ===================================================== */

        .profile-menu .profile-info {
          display: flex;

          flex-direction: column;

          align-items: flex-start;

          justify-content: center;

          min-width: 90px;
        }

        .profile-menu .profile-info strong {
          display: block;

          margin: 0;

          color: #ffffff;

          font-size: 13px;

          font-weight: 700;

          line-height: 16px;
        }

        .profile-menu .profile-info small {
          display: block;

          margin-top: 1px;

          color: #9da9c2;

          font-size: 9px;

          line-height: 12px;
        }


        /* =====================================================
           DROPDOWN
        ===================================================== */

        .profile-dropdown {
          position: absolute;

          top: calc(100% + 9px);

          right: 0;

          width: 145px;

          padding: 6px;

          background: #111d33;

          border: 1px solid rgba(255, 255, 255, 0.09);

          border-radius: 10px;

          box-shadow:
            0 15px 35px rgba(0, 0, 0, 0.35);

          z-index: 99999;

          animation: profileDropdown 0.18s ease;
        }


        /* =====================================================
           DROPDOWN ARROW
        ===================================================== */

        .profile-dropdown::before {
          content: "";

          position: absolute;

          top: -5px;

          right: 21px;

          width: 9px;
          height: 9px;

          background: #111d33;

          border-left: 1px solid rgba(255, 255, 255, 0.09);

          border-top: 1px solid rgba(255, 255, 255, 0.09);

          transform: rotate(45deg);
        }


        /* =====================================================
           DROPDOWN ITEM
        ===================================================== */

        .profile-dropdown-item {
          width: 100%;

          display: flex;

          align-items: center;

          gap: 9px;

          padding: 9px 10px;

          border: none;

          border-radius: 7px;

          background: transparent;

          color: #cbd4e5;

          font-family: inherit;

          font-size: 12px;

          font-weight: 500;

          text-align: left;

          cursor: pointer;

          transition: all 0.18s ease;
        }


        .profile-dropdown-item svg {
          color: #8b96ab;

          flex-shrink: 0;
        }


        .profile-dropdown-item:hover {
          background: rgba(99, 102, 241, 0.14);

          color: #ffffff;
        }


        .profile-dropdown-item:hover svg {
          color: #8c90ff;
        }


        /* =====================================================
           LOGOUT
        ===================================================== */

        .profile-dropdown-item.logout {
          color: #ef9a9a;
        }

        .profile-dropdown-item.logout svg {
          color: #df7777;
        }

        .profile-dropdown-item.logout:hover {
          background: rgba(239, 68, 68, 0.10);

          color: #ffaaaa;
        }

        .profile-dropdown-item.logout:hover svg {
          color: #ff8585;
        }


        /* =====================================================
           ANIMATION
        ===================================================== */

        @keyframes profileDropdown {

          from {
            opacity: 0;
            transform: translateY(-5px) scale(0.98);
          }

          to {
            opacity: 1;
            transform: translateY(0) scale(1);
          }

        }


        /* =====================================================
           RESPONSIVE COMPACT RATIO
        ===================================================== */

        @media (max-width: 1080px) {

          .profile-menu .profile-info {
            display: none;
          }

          .profile-menu .profile {
            gap: 4px;
            padding: 4px 6px;
          }

          .profile-dropdown {
            right: -5px;
          }

        }

      `}</style>
    </>
  );
}

export default Header;