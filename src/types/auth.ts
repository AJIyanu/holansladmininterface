export type UserRole =
  | {
      id: string | number;
      name: string;
      code?: string;
    }
  | string
  | number;

export interface UserProfile {
  id: string;
  employee_id?: string;
  job_title?: string;
  employment_type?: string;
  start_date?: string | null;
  end_date?: string | null;
  phone_number?: string;
  address?: string;
  middle_name?: string;
  sex?: string;
  date_of_birth?: string | null;
  nationality?: string;
  profile_picture_url?: string | null;
  profile_picture_updated_at?: string | null;
  department?:
    | {
        id: string;
        name: string;
        code?: string;
      }
    | string
    | null;
  reports_to?: {
    user: {
      first_name: string;
      last_name: string;
    };
  } | null;
}

export function getProfilePictureUrl(
  profile: UserProfile | null,
): string | null {
  if (!profile?.profile_picture_url) return null;
  const updated = profile.profile_picture_updated_at;
  return `/api/account/profile-picture${updated ? `?v=${encodeURIComponent(updated)}` : ""}`;
}

export function getDepartmentLabel(profile: UserProfile | null): string {
  const department = profile?.department;

  if (!department) return "";
  if (typeof department === "string") return department;

  return department.code
    ? `${department.name} (${department.code})`
    : department.name;
}

export interface CurrentUser {
  id: string;
  username: string;
  email: string;
  first_name: string;
  last_name: string;
  is_staff: boolean;
  is_active: boolean;
  is_superuser: boolean;
  can_view_system_health?: boolean;
  roles: UserRole[];
  permissions: string[];
  profile: UserProfile | null;
}

export function getUserDisplayName(user: CurrentUser): string {
  const fullName = `${user.first_name} ${user.last_name}`.trim();

  return fullName || user.username || user.email;
}

export function getPrimaryRole(user: CurrentUser): string {
  const role = user.roles[0];

  if (typeof role === "object" && role !== null) {
    return role.name;
  }

  if (typeof role === "string") {
    return role;
  }

  return user.profile?.job_title || "Staff";
}

export function hasPermission(
  user: CurrentUser,
  permission?: string | string[],
): boolean {
  if (!permission) {
    return true;
  }

  if (user.is_superuser) {
    return true;
  }

  const userPermissions = new Set(user.permissions ?? []);

  if (Array.isArray(permission)) {
    return user.permissions.some((permission) =>
      userPermissions.has(permission),
    );
  }

  // console.log("Checking permission for user:", user.username, "Permission:", user.permissions);
  return user.permissions.includes(permission);
}
