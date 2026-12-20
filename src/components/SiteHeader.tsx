import { getCurrentDbUser, isClerkConfigured } from "@/lib/auth";
import { listCategories } from "@/lib/queries";
import { Navbar } from "./Navbar";

export async function SiteHeader() {
  const [user, categories] = await Promise.all([
    getCurrentDbUser(),
    listCategories(),
  ]);

  return (
    <Navbar
      user={
        user
          ? {
              id: user.id,
              fullName: user.fullName,
              role: user.role,
              avatarUrl: user.avatarUrl,
            }
          : null
      }
      categories={categories}
      clerkEnabled={isClerkConfigured()}
    />
  );
}
