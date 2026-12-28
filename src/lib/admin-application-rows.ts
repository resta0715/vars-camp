export function applicationEmailKey(value: string | null | undefined) {
  return String(value || "").trim().toLowerCase();
}

export function isPendingApplicationStatus(status: string | null | undefined) {
  return (status || "pending") === "pending";
}

type GuestRow = {
  email?: string | null;
  status?: string | null;
};

type MemberRow = {
  email?: string | null;
  instructor_application_status?: string | null;
};

/**
 * 審査中の申込は必ず残す。
 * 同じメールの新しい申込や、すでにプロフィールがある人で、審査中の行まで落とさない。
 */
export function selectVisibleApplications<G extends GuestRow, M extends MemberRow>(
  guests: G[],
  members: M[]
): { guests: G[]; members: M[] } {
  const pendingGuestEmails = new Set<string>();
  for (const row of guests) {
    if (!isPendingApplicationStatus(row.status)) continue;
    const email = applicationEmailKey(row.email);
    if (email) pendingGuestEmails.add(email);
  }

  const memberEmails = new Set<string>();
  for (const row of members) {
    const email = applicationEmailKey(row.email);
    if (email) memberEmails.add(email);
  }

  const seenSettledGuestEmail = new Set<string>();
  const visibleGuests: G[] = [];
  for (const row of guests) {
    const email = applicationEmailKey(row.email);
    if (isPendingApplicationStatus(row.status)) {
      visibleGuests.push(row);
      continue;
    }
    if (email && memberEmails.has(email)) continue;
    if (email && seenSettledGuestEmail.has(email)) continue;
    if (email) seenSettledGuestEmail.add(email);
    visibleGuests.push(row);
  }

  const seenMemberEmail = new Set<string>();
  const visibleMembers: M[] = [];
  for (const row of members) {
    const email = applicationEmailKey(row.email);
    const pending = isPendingApplicationStatus(row.instructor_application_status);
    if (pending && email && pendingGuestEmails.has(email)) continue;
    if (!pending && email && seenMemberEmail.has(email)) continue;
    if (email) seenMemberEmail.add(email);
    visibleMembers.push(row);
  }

  return { guests: visibleGuests, members: visibleMembers };
}
