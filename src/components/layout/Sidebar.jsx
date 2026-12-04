import { NavLink, Link } from "react-router-dom";
import { useRef } from "react";

import {
  LayoutDashboard,
  Home,
  Users,
  MessageSquareWarning,
  CreditCard,
  UserRoundCheck,
  Building2,
  Megaphone,
  UsersRound,
  Car,
  ShieldCheck,
  UserCircle,
  X,
  HelpCircle,
  ArrowRight,
  FileText,
  Sparkles,
  Wrench,
  Bell,
} from "lucide-react";
import { canOpen, MOBILE_NAV, ROLES } from "../../config/access";
import ApartmentLogo from "../common/ApartmentLogo";

const menuItems = [
  {
    name: "Dashboard",
    path: "/",
    icon: LayoutDashboard,
  },
  {
    name: "My Home",
    path: "/profile",
    icon: Home,
  },
  {
    name: "Residents",
    path: "/residents",
    icon: Users,
  },
  {
    name: "Complaints",
    path: "/complaints",
    icon: MessageSquareWarning,
  },
  {
    name: "Payments",
    path: "/payments",
    icon: CreditCard,
  },
  {
    name: "Visitors",
    path: "/visitors",
    icon: UserRoundCheck,
  },
  {
    name: "Facilities",
    path: "/facilities",
    icon: Building2,
  },
  {
    name: "Notices",
    path: "/notices",
    icon: Megaphone,
  },
  {
    name: "Community",
    path: "/community",
    icon: UsersRound,
  },
  {
    name: "Parking",
    path: "/parking",
    icon: Car,
  },
  {
    name: "Security",
    path: "/security",
    icon: ShieldCheck,
  },
  {
    name: "Maintenance Team",
    path: "/maintenance",
    icon: Wrench,
  },
];

// Short labels + icons for the phone bottom bar
const mobileLinks = {
  "/": ["Home", Home],
  "/residents": ["Residents", Users],
  "/complaints": ["Complaints", MessageSquareWarning],
  "/payments": ["Payments", CreditCard],
  "/facilities": ["Facilities", Building2],
  "/community": ["Community", UsersRound],
  "/parking": ["Parking", Car],
  "/notices": ["Notices", Megaphone],
  "/profile": ["Profile", UserCircle],
  "/security": ["Security", ShieldCheck],
  "/maintenance": ["Maintenance", Wrench],
  "/visitors": ["Visitors", UserRoundCheck],
  "/notifications": ["Alerts", Bell],
};

function Sidebar({ isMobileNavOpen, onMobileNavClose, user }) {
  const role = user?.role || ROLES.RESIDENT;
  const visibleItems = menuItems
    .filter((item) => canOpen(role, item.path))
    .map((item) => {
      if (item.path === "/profile") {
        return { ...item, name: role === ROLES.RESIDENT ? "My Home" : "My Profile" };
      }
      return item;
    });
  const mobilePaths = MOBILE_NAV[role] || MOBILE_NAV[ROLES.RESIDENT];
  const pointerStart = useRef(null);

  const handlePointerDown = (event) => {
    if (!event.isPrimary || event.pointerType !== "touch") {
      return;
    }

    pointerStart.current = {
      x: event.clientX,
      y: event.clientY,
      pointerId: event.pointerId,
    };
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const handlePointerUp = (event) => {
    if (!pointerStart.current || event.pointerType !== "touch") {
      return;
    }

    const swipeDistanceX = event.clientX - pointerStart.current.x;
    const swipeDistanceY = Math.abs(event.clientY - pointerStart.current.y);
    pointerStart.current = null;

    if (swipeDistanceX < -60 && Math.abs(swipeDistanceX) > swipeDistanceY) {
      onMobileNavClose();
    }
  };

  const handlePointerMove = (event) => {
    if (!pointerStart.current || event.pointerType !== "touch") {
      return;
    }

    const swipeDistanceX = event.clientX - pointerStart.current.x;
    const swipeDistanceY = Math.abs(event.clientY - pointerStart.current.y);

    if (swipeDistanceX < -35 && Math.abs(swipeDistanceX) > swipeDistanceY) {
      pointerStart.current = null;
      onMobileNavClose();
    }
  };

  return (
    <>
      <nav
        className="mobile-nav"
        aria-label="Mobile navigation"
      >
        {mobilePaths.map((path) => {
          const [label, Icon] = mobileLinks[path] || [path.slice(1) || "Home", Home];
          return (
            <NavLink key={path} to={path} end={path === "/"} className={({ isActive }) => `mobile-nav-link ${isActive ? "active" : ""}`}>
              <Icon size={21} />
              <span>{label}</span>
            </NavLink>
          );
        })}
      </nav>

      <aside
        className={`sidebar ${isMobileNavOpen ? "open" : ""}`}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={() => {
          pointerStart.current = null;
        }}
      >

        <button
          className="mobile-sidebar-close"
          type="button"
          aria-label="Close navigation"
          onClick={onMobileNavClose}
        >
          <X size={22} />
        </button>

        {/* LOGO */}
        <div className="logo-section">

          <div className="logo-icon">
            <ApartmentLogo size={47} />
          </div>

          <div>
            <h2>My</h2>
            <h3>Apartment</h3>
            <span>Better Living. Together.</span>
          </div>

        </div>


        {/* MENU */}
        <nav className="sidebar-menu">

          {visibleItems.map((item) => {

            const Icon = item.icon;

            return (
              <NavLink
                key={item.name}
                to={item.path}
                className={({ isActive }) =>
                  `sidebar-link ${isActive ? "active" : ""}`
                }
                onClick={onMobileNavClose}
              >
                <Icon size={19} />
                <span>{item.name}</span>
              </NavLink>
            );

          })}

        </nav>


        {/* BOTTOM */}
        <div className="sidebar-bottom">

          <div className="promo-card">

            <div className="promo-icon">

              <div className="promo-glow" />

              <Building2
                className="promo-building"
                size={31}
              />

              <FileText
                className="promo-document"
                size={18}
              />

              <ShieldCheck
                className="promo-shield"
                size={15}
              />

              <Sparkles
                className="promo-sparkle"
                size={12}
              />

            </div>


            <h3>Smart Living</h3>
            <h3>Made Simple</h3>

            <p>
              Manage your apartment society from one
              powerful platform.
            </p>


            {/* EXPLORE FEATURES */}
            <Link
              to="/features"
              className="explore-features-btn"
            >
              Explore Features
              <ArrowRight size={13} />
            </Link>

          </div>


          {/* HELP */}
          <NavLink
            className={({ isActive }) => `sidebar-help-link ${isActive ? "active" : ""}`}
            to="/help-support"
            onClick={onMobileNavClose}
          >
            <HelpCircle size={18} />
            <span>Help & Support</span>
          </NavLink>

        </div>

      </aside>


      {/* =====================================================
          EXPLORE FEATURES CSS
      ===================================================== */}

      <style>{`

        .explore-features-btn {
          display: flex;
          align-items: center;
          justify-content: center;

          gap: 6px;

          padding: 8px 12px;

          border-radius: 7px;

          background:
            linear-gradient(
              135deg,
              #6842df,
              #7c4ee5
            );

          color: white;

          text-decoration: none;

          font-size: 10px;

          font-weight: 600;

          cursor: pointer;

          transition:
            transform 0.15s ease,
            box-shadow 0.15s ease;
        }


        /* Mouse cursor is over the button */
        .explore-features-btn:hover {

          transform: scale(1.01);

          box-shadow:
            0 4px 12px
            rgba(124, 78, 229, 0.25);
        }


        /* Arrow moves slightly */
        .explore-features-btn:hover svg {

          transform: translateX(2px);
        }


        .explore-features-btn svg {

          transition:
            transform 0.15s ease;
        }

      `}</style>
    </>
  );
}

export default Sidebar;