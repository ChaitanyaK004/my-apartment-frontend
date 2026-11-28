// Which roles may open which page. Pages not listed are open to every logged-in user.
// The backend enforces the same rules on its API, this keeps menus and routes role-specific.
export const ROLES = {
  ADMIN: "Admin",
  RESIDENT: "Resident",
  GUARD: "Security Guard",
  MAINTENANCE: "Maintenance Staff",
};
const { ADMIN, RESIDENT, GUARD, MAINTENANCE } = ROLES;

export const ROUTE_ROLES = {
  "/residents": [ADMIN], // Manage residents: Admin only
  "/complaints": [ADMIN, RESIDENT, GUARD, MAINTENANCE], // Complaints management
  "/payments": [ADMIN, RESIDENT], // Financial records / own payments
  "/visitors": [ADMIN, RESIDENT, GUARD], // Visitor requests & gate verification
  "/facilities": [ADMIN, RESIDENT, GUARD], // Facility management & booking (Guard checks reservations)
  "/community": [ADMIN, RESIDENT],
  "/parking": [ADMIN, RESIDENT, GUARD],
  "/security": [ADMIN, GUARD, RESIDENT, MAINTENANCE],
  "/maintenance": [ADMIN, RESIDENT, MAINTENANCE], // Maintenance tasks
  "/reports": [ADMIN],
};

export const canOpen = (role, path) => !ROUTE_ROLES[path] || ROUTE_ROLES[path].includes(role);

// Five shortcuts in the bottom bar on phones, per role
export const MOBILE_NAV = {
  [ADMIN]: ["/", "/residents", "/maintenance", "/payments", "/security"],
  [RESIDENT]: ["/", "/complaints", "/visitors", "/facilities", "/payments"],
  [GUARD]: ["/", "/visitors", "/security", "/notices", "/profile"],
  [MAINTENANCE]: ["/", "/maintenance", "/complaints", "/notices", "/profile"],
};
