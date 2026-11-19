import { Link } from "react-router-dom";
import {
  Users,
  WalletCards,
  MessageCircleWarning,
  HeartPulse,
  Building2,
  ShieldCheck,
  UserCheck,
  Wrench,
  Clock,
} from "lucide-react";

const icons = {
  residents: Users,
  maintenance: WalletCards,
  complaints: MessageCircleWarning,
  health: HeartPulse,
  facilities: Building2,
  security: ShieldCheck,
  visitors: UserCheck,
  tasks: Wrench,
  time: Clock,
};

function StatCard({
  type,
  icon,
  title,
  value,
  subtitle,
  color = "purple",
  to,
}) {
  const Icon = icon || icons[type] || Users;

  const content = (
    <>
      <div className={`stat-icon ${color}`}>
        <Icon size={22} />
      </div>

      <div className="stat-content">
        <p>{title}</p>
        <h2>{value}</h2>
        <span>{subtitle}</span>
      </div>
    </>
  );

  if (to) {
    return (
      <Link
        to={to}
        className="stat-card"
        style={{ textDecoration: "none", color: "inherit", cursor: "pointer" }}
      >
        {content}
      </Link>
    );
  }

  return <div className="stat-card">{content}</div>;
}

export default StatCard;
