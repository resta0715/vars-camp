import { createClient } from "@/lib/supabase/server";
import { uniqueSlugs } from "@/lib/seminar-taxonomy";

export async function loadPersonMajorSlugs(): Promise<string[]> {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return [];
    const { data, error } = await supabase
      .from("profiles")
      .select("major_slugs")
      .eq("id", user.id)
      .maybeSingle();
    if (error || !data) return [];
    return uniqueSlugs((data as { major_slugs?: string[] | null }).major_slugs);
  } catch {
    return [];
  }
}
