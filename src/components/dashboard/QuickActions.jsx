import { Link } from "react-router-dom";
import {
  MessageSquareWarning,
  CreditCard,
  Building2,
  UserPlus,
} from "lucide-react";

const DEFAULT_ACTIONS = [
  {
    title: "Raise Complaint",
    icon: MessageSquareWarning,
    color: "purple",
    to: "/complaints",
  },
  {
    title: "Make Payment",
    icon: CreditCard,
    color: "green",
    to: "/payments",
  },
  {
    title: "Book Facility",
    icon: Building2,
    color: "blue",
    to: "/facilities",
  },
  {
    title: "Invite Visitor",
    icon: UserPlus,
    color: "orange",
    to: "/visitors",
  },
];

function QuickActions({ actions = DEFAULT_ACTIONS }) {
  const items = actions && actions.length ? actions : DEFAULT_ACTIONS;

  return (
    <div className="quick-actions">
      {items.map((action) => {
        const Icon = action.icon;
        const content = (
          <>
            <div className={`quick-icon ${action.color || "purple"}`}>
              {Icon && <Icon size={21} />}
            </div>
            <span>{action.title}</span>
          </>
        );

        if (action.to) {
          return (
            <Link
              to={action.to}
              className="quick-action"
              key={action.title}
              style={{ textDecoration: "none", color: "inherit" }}
            >
              {content}
            </Link>
          );
        }

        return (
          <button
            type="button"
            className="quick-action"
            key={action.title}
            onClick={action.onClick}
            style={{ cursor: "pointer", border: "none", background: "transparent" }}
          >
            {content}
          </button>
        );
      })}
    </div>
  );
}

export default QuickActions;
