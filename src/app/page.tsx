import { redirect } from "next/navigation";

import { getAnonClient } from "@/lib/supabase/anon";

export const dynamic = "force-dynamic";

export default async function Home() {
  const { data } = await getAnonClient()
    .from("orgs")
    .select("slug")
    .eq("is_active", true)
    .order("created_at", { ascending: true })
    .limit(1)
    .maybeSingle();

  redirect(data ? `/s/${data.slug}` : "/onboarding");
}