import { createContext, useContext } from "react";
import { AlertTriangle, BellRing, FileWarning, Megaphone, ShieldAlert, UsersRound, Wrench } from "lucide-react";

export const NotificationsContext = createContext(null);
export const useNotifications = () => useContext(NotificationsContext);

// How each notification type looks (icon + colour class used in the bell popup and the inbox)
export const TYPE_STYLE = {
  Emergency: { icon: AlertTriangle, color: "emergency", label: "Emergency" },
  Maintenance: { icon: Wrench, color: "maintenance", label: "Maintenance" },
  Security: { icon: ShieldAlert, color: "security", label: "Security" },
  Visitor: { icon: UsersRound, color: "visitors", label: "Visitors" },
  Announcement: { icon: Megaphone, color: "notices", label: "Announcements" },
  Complaint: { icon: FileWarning, color: "complaints", label: "Complaints" },
  System: { icon: BellRing, color: "payments", label: "System" },
};
