import type { Metadata } from "next";
import AdminDashboard from "@/components/admin/AdminDashboard";
import { requireAdminPageSession } from "@/lib/auth";
import { listPosts, readResume, readSiteContent } from "@/lib/storage";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Painel Administrativo | Caio Detz",
  robots: { index: false, follow: false },
};

export default async function AdminPage() {
  const session = await requireAdminPageSession();

  const [site, posts, resumeDoc] = await Promise.all([
    readSiteContent(),
    listPosts({ includeDrafts: true }),
    readResume(),
  ]);

  return (
    <AdminDashboard
      username={session.sub}
      initialSite={site}
      initialPosts={posts}
      initialResume={resumeDoc}
    />
  );
}
