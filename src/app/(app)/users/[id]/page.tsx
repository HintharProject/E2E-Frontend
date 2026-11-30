import { UserProfileView } from "@/components/features/users/user-profile-view";

/**
 * User profile page — thin server shell.
 *
 * Accepts both UUID (/users/<uuid>) and handle (/users/@<username>),
 * decoding %40 from App Router params before passing to UserProfileView.
 */
export default async function UserProfilePage(props: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await props.params;
  let decodedId = id;
  try {
    decodedId = decodeURIComponent(id);
  } catch {
    decodedId = id;
  }
  return <UserProfileView userId={decodedId} />;
}
