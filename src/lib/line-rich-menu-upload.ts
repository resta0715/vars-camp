import { readFile } from "fs/promises";
import path from "path";
import { lineChannelAccessToken } from "@/lib/line";
import { saveRichMenuId, setDefaultRichMenu } from "@/lib/line-menu";

async function lineJson(pathUrl: string, init: RequestInit = {}) {
  const token = lineChannelAccessToken("viewer");
  if (!token) throw new Error("LINE_CHANNEL_ACCESS_TOKEN がありません");
  const response = await fetch(`https://api.line.me${pathUrl}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      ...(init.headers || {}),
    },
  });
  const body = await response.text();
  if (!response.ok) throw new Error(body || `LINE ${response.status}`);
  return body ? (JSON.parse(body) as Record<string, unknown>) : {};
}

async function uploadImage(richMenuId: string, filePath: string) {
  const token = lineChannelAccessToken("viewer");
  if (!token) throw new Error("LINE_CHANNEL_ACCESS_TOKEN がありません");
  const image = await readFile(filePath);
  const response = await fetch(
    `https://api-data.line.me/v2/bot/richmenu/${encodeURIComponent(richMenuId)}/content`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "image/png",
      },
      body: image,
    }
  );
  if (!response.ok) {
    throw new Error((await response.text()) || `LINE image ${response.status}`);
  }
}

async function createOne(kind: "viewer" | "instructor") {
  const dir = path.join(process.cwd(), "public/line");
  const jsonName = kind === "viewer" ? "rich-menu-6.json" : "rich-menu-instructor.json";
  const pngName = kind === "viewer" ? "rich-menu-6.png" : "rich-menu-instructor.png";
  const json = JSON.parse(await readFile(path.join(dir, jsonName), "utf8")) as Record<string, unknown>;
  const created = await lineJson("/v2/bot/richmenu", {
    method: "POST",
    body: JSON.stringify(json),
  });
  const richMenuId = String(created.richMenuId || "");
  if (!richMenuId) throw new Error("richMenuId が返りませんでした");
  await uploadImage(richMenuId, path.join(dir, pngName));
  await saveRichMenuId(kind, richMenuId);
  return richMenuId;
}

export async function registerUnifiedRichMenus(): Promise<{
  viewer: string;
  instructor: string;
}> {
  const viewer = await createOne("viewer");
  const instructor = await createOne("instructor");
  await setDefaultRichMenu("viewer");
  return { viewer, instructor };
}
