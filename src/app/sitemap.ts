import type { MetadataRoute } from "next";
import { getChapterMetas } from "@/lib/content";
import { DUNGEONS } from "@/data/dungeons";
import { createSupabaseAdmin } from "@/lib/supabase-admin";

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "https://ai-island-web.snowrealm.pet";

// 不在 build time 跑（4 個大 query 各 5000 條 + 章節、Zeabur 60s 超時）
// first request 才 generate、之後 1 小時 cache
export const revalidate = 3600;
export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const chapters = await getChapterMetas();
  const now = new Date();

  const staticRoutes: MetadataRoute.Sitemap = [
    { url: SITE_URL, lastModified: now, changeFrequency: "weekly", priority: 1 },
    { url: `${SITE_URL}/chapters`, lastModified: now, changeFrequency: "weekly", priority: 0.95 },
    { url: `${SITE_URL}/courses`, lastModified: now, changeFrequency: "monthly", priority: 0.9 },
    { url: `${SITE_URL}/forum`, lastModified: now, changeFrequency: "daily", priority: 0.8 },
    { url: `${SITE_URL}/blogs`, lastModified: now, changeFrequency: "daily", priority: 0.8 },
    { url: `${SITE_URL}/career`, lastModified: now, changeFrequency: "monthly", priority: 0.7 },
    { url: `${SITE_URL}/dictionary`, lastModified: now, changeFrequency: "weekly", priority: 0.85 },
    { url: `${SITE_URL}/opportunities`, lastModified: now, changeFrequency: "daily", priority: 0.8 },
    { url: `${SITE_URL}/leaderboard`, lastModified: now, changeFrequency: "daily", priority: 0.6 },
    { url: `${SITE_URL}/creator-island/showcase`, lastModified: now, changeFrequency: "daily", priority: 0.7 },
    { url: `${SITE_URL}/works`, lastModified: now, changeFrequency: "daily", priority: 0.7 },
    { url: `${SITE_URL}/notes/public`, lastModified: now, changeFrequency: "daily", priority: 0.6 },
    { url: `${SITE_URL}/notes/market`, lastModified: now, changeFrequency: "weekly", priority: 0.5 },
    { url: `${SITE_URL}/fortune`, lastModified: now, changeFrequency: "daily", priority: 0.5 },
    { url: `${SITE_URL}/daily`, lastModified: now, changeFrequency: "daily", priority: 0.5 },
    { url: `${SITE_URL}/pricing`, lastModified: now, changeFrequency: "monthly", priority: 0.6 },
    { url: `${SITE_URL}/changelog`, lastModified: now, changeFrequency: "weekly", priority: 0.5 },
    { url: `${SITE_URL}/privacy`, lastModified: now, changeFrequency: "yearly", priority: 0.3 },
    { url: `${SITE_URL}/terms`, lastModified: now, changeFrequency: "yearly", priority: 0.3 },
    { url: `${SITE_URL}/cookies`, lastModified: now, changeFrequency: "yearly", priority: 0.3 },
  ];

  const courseRoutes: MetadataRoute.Sitemap = DUNGEONS.map((d) => ({
    url: `${SITE_URL}/courses/${d.slug}`,
    lastModified: now,
    changeFrequency: "monthly" as const,
    priority: 0.8,
  }));

  const chapterRoutes: MetadataRoute.Sitemap = chapters.map((c: any) => ({
    url: `${SITE_URL}/chapters/${encodeURIComponent(c.id)}`,
    // 用實際 updated_at（章節後台編輯有更新時、Google 才知道要重爬）
    lastModified: c.updatedAt ? new Date(c.updatedAt) : now,
    changeFrequency: "monthly" as const,
    priority: 0.8,
  }));

  // 程式辭典（2500+ 條、全站最大的長尾 SEO 資產）+ 機會島詳情頁
  let dictionaryRoutes: MetadataRoute.Sitemap = [];
  let opportunityRoutes: MetadataRoute.Sitemap = [];
  try {
    const admin = createSupabaseAdmin();
    // PostgREST 一次最多 1000 筆 → 用 range 分頁撈滿（同 content.ts fetchAllLessons 的雷）
    const terms: { slug: string; updated_at: string | null }[] = [];
    for (let from = 0; from < 20000; from += 1000) {
      const { data, error } = await admin
        .from("dictionary_terms")
        .select("slug, updated_at")
        .eq("domain", "programming")
        .order("slug")
        .range(from, from + 999);
      if (error || !data?.length) break;
      terms.push(...(data as any[]));
      if (data.length < 1000) break;
    }
    dictionaryRoutes = terms.map((t) => ({
      url: `${SITE_URL}/dictionary/${encodeURIComponent(t.slug)}`,
      lastModified: t.updated_at ? new Date(t.updated_at) : now,
      changeFrequency: "monthly" as const,
      priority: 0.6,
    }));

    const { data: opps } = await admin
      .from("opportunities")
      .select("id, last_verified_at, created_at")
      .neq("status", "closed")
      .limit(1000);
    opportunityRoutes = ((opps as any[]) ?? []).map((o) => ({
      url: `${SITE_URL}/opportunities/${encodeURIComponent(o.id)}`,
      lastModified: o.last_verified_at || o.created_at ? new Date(o.last_verified_at || o.created_at) : now,
      changeFrequency: "weekly" as const,
      priority: 0.6,
    }));
  } catch {
    // DB 不通就略過、不讓 sitemap 失敗
  }

  // 動態：公開部落格文章 + 用戶部落格主頁
  let blogRoutes: MetadataRoute.Sitemap = [];
  let forumRoutes: MetadataRoute.Sitemap = [];
  try {
    const admin = createSupabaseAdmin();
    const [{ data: articles }, { data: blogUsers }, { data: boards }, { data: threads }] = await Promise.all([
      admin
        .from("user_blog_articles")
        .select("user_slug:profiles(username), slug, updated_at")
        .eq("is_public", true)
        .is("deleted_at", null)
        .order("updated_at", { ascending: false })
        .limit(5000),
      admin
        .from("profiles")
        .select("username, updated_at")
        .not("username", "is", null)
        .limit(5000),
      admin.from("forum_boards").select("slug").order("sort_order"),
      admin
        .from("forum_threads")
        .select("id, updated_at")
        .is("deleted_at", null)
        .order("updated_at", { ascending: false })
        .limit(5000),
    ] as any);

    blogRoutes = [
      ...((articles as any[]) ?? [])
        .filter((a) => a.user_slug?.username && a.slug)
        .map((a: any) => ({
          url: `${SITE_URL}/blogs/${encodeURIComponent(a.user_slug.username)}/${encodeURIComponent(a.slug)}`,
          lastModified: a.updated_at ? new Date(a.updated_at) : now,
          changeFrequency: "weekly" as const,
          priority: 0.7,
        })),
      ...((blogUsers as any[]) ?? []).map((u: any) => ({
        url: `${SITE_URL}/blogs/${encodeURIComponent(u.username)}`,
        lastModified: u.updated_at ? new Date(u.updated_at) : now,
        changeFrequency: "weekly" as const,
        priority: 0.5,
      })),
    ];

    forumRoutes = [
      ...((boards as any[]) ?? []).map((b: any) => ({
        url: `${SITE_URL}/forum/${encodeURIComponent(b.slug)}`,
        lastModified: now,
        changeFrequency: "daily" as const,
        priority: 0.6,
      })),
      ...((threads as any[]) ?? []).map((t: any) => ({
        url: `${SITE_URL}/forum/thread/${encodeURIComponent(t.id)}`,
        lastModified: t.updated_at ? new Date(t.updated_at) : now,
        changeFrequency: "weekly" as const,
        priority: 0.5,
      })),
    ];
  } catch {
    // DB 暫不通也別讓 sitemap 整個失敗、靜態 + 章節先頂著
  }

  // 公開 UGC：作品牆（is_showcased）/ 公開貼文 / 公開筆記 / 公開作品集 / 職業路線詳情
  // 只入公開的，私人（messages/avatar/admin/me）不入。失敗不讓 sitemap 掛掉。
  let ugcRoutes: MetadataRoute.Sitemap = [];
  try {
    const admin = createSupabaseAdmin();
    const [works, posts, notes, portfolios] = await Promise.all([
      admin.from("ci_works").select("id, updated_at").eq("is_showcased", true).order("updated_at",{ascending:false}).limit(5000),
      admin.from("ci_posts").select("id, created_at").eq("visibility","public").eq("status","published").order("created_at",{ascending:false}).limit(5000),
      admin.from("notes").select("id, updated_at").eq("is_public", true).order("updated_at",{ascending:false}).limit(5000),
      admin.from("portfolios").select("slug, updated_at, profiles(username)").eq("is_public", true).limit(5000),
    ] as any);
    const mk=(rows:any[],fn:(r:any)=>string|null)=>((rows??[]).map((r:any)=>{const u=fn(r);return u?{url:u,lastModified:r.updated_at||r.created_at?new Date(r.updated_at||r.created_at):now,changeFrequency:"weekly" as const,priority:0.6}:null}).filter(Boolean) as MetadataRoute.Sitemap);
    ugcRoutes=[
      ...mk(works.data,(r)=>`${SITE_URL}/works/${encodeURIComponent(r.id)}`),
      ...mk(posts.data,(r)=>`${SITE_URL}/creator-island/p/${encodeURIComponent(r.id)}`),
      ...mk(notes.data,()=>`${SITE_URL}/notes/public`),
      ...mk(portfolios.data,(r)=>r.profiles?.username&&r.slug?`${SITE_URL}/portfolio/${encodeURIComponent(r.profiles.username)}/${encodeURIComponent(r.slug)}`:null),
    ];
    try{ const { CAREER_PATHS } = await import("@/lib/types");
      ugcRoutes.push(...Object.keys(CAREER_PATHS).map(id=>({url:`${SITE_URL}/career/${encodeURIComponent(id)}`,lastModified:now,changeFrequency:"monthly" as const,priority:0.7})));
    }catch{}
  } catch {}
  const all = [...staticRoutes, ...courseRoutes, ...chapterRoutes, ...dictionaryRoutes, ...opportunityRoutes, ...blogRoutes, ...forumRoutes, ...ugcRoutes];
  // Dedupe by URL and drop entries with invalid lastModified (GSC errors).
  const seen = new Set<string>();
  return all.filter((e) => {
    if (!e.url || seen.has(e.url)) return false;
    seen.add(e.url);
    const d = e.lastModified instanceof Date ? e.lastModified : new Date(e.lastModified as any);
    return !Number.isNaN(d.getTime());
  });
}
