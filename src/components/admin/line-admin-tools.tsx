"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { LineFollowersList, type LineFollowerListItem, type InstructorBindOption } from "@/components/admin/line-followers-list";
import { LineMessagePanel, type LineSendTarget } from "@/components/admin/line-message-panel";

const STORAGE_KEY = "vars-camp-line-send-ids";

function readStoredIds(): string[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((id): id is string => typeof id === "string" && id.startsWith("U"));
  } catch {
    return [];
  }
}

function toSendTarget(
  row: LineFollowerListItem,
  targets: LineSendTarget[],
  audience: "viewer" | "instructor"
): LineSendTarget {
  const match = targets.find((item) => item.line_user_id === row.line_user_id);
  if (match) return match;
  return {
    line_user_id: row.line_user_id,
    display_name: row.display_name,
    status: row.status,
    audience,
    linked: Boolean(row.profile_id),
  };
}

export function LineAdminTools({
  audience,
  targets,
  followers,
  title,
  description,
  linkedLabel,
  instructors,
}: {
  audience: "viewer" | "instructor";
  targets: LineSendTarget[];
  followers: LineFollowerListItem[];
  title: string;
  description: string;
  linkedLabel: string;
  instructors: InstructorBindOption[];
}) {
  const [selected, setSelected] = useState<LineSendTarget[]>([]);
  const [pick, setPick] = useState(0);
  const selectedRef = useRef(selected);
  selectedRef.current = selected;
  const skipStoreWrite = useRef(true);

  useEffect(() => {
    const ids =
      selectedRef.current.length > 0
        ? selectedRef.current.map((item) => item.line_user_id)
        : readStoredIds();
    if (ids.length === 0) return;
    const restored = ids
      .map((id) => targets.find((item) => item.line_user_id === id))
      .filter((item): item is LineSendTarget => Boolean(item));
    if (restored.length === 0) {
      try {
        sessionStorage.removeItem(STORAGE_KEY);
      } catch {
        // 保存先がなくても、画面上の選択は使える
      }
      if (selectedRef.current.length > 0) {
        selectedRef.current = [];
        setSelected([]);
      }
      return;
    }
    setSelected((prev) => {
      const same =
        prev.length === restored.length &&
        prev.every(
          (item, index) =>
            item.line_user_id === restored[index]?.line_user_id &&
            item.display_name === restored[index]?.display_name &&
            item.status === restored[index]?.status &&
            item.audience === restored[index]?.audience
        );
      return same ? prev : restored;
    });
  }, [targets]);

  useEffect(() => {
    if (skipStoreWrite.current) {
      skipStoreWrite.current = false;
      return;
    }
    try {
      sessionStorage.setItem(
        STORAGE_KEY,
        JSON.stringify(selected.map((item) => item.line_user_id))
      );
    } catch {
      // 保存できない環境では、この画面を開いている間だけ選択を保持する
    }
  }, [selected]);

  const selectedIds = useMemo(() => selected.map((item) => item.line_user_id), [selected]);

  const applySelected = (next: LineSendTarget[], added: boolean) => {
    selectedRef.current = next;
    setSelected(next);
    if (added) setPick((value) => value + 1);
  };

  const toggleTarget = (next: LineSendTarget) => {
    const prev = selectedRef.current;
    const exists = prev.some((item) => item.line_user_id === next.line_user_id);
    if (!exists && next.status !== "followed") return;
    applySelected(
      exists ? prev.filter((item) => item.line_user_id !== next.line_user_id) : [...prev, next],
      !exists
    );
  };

  const setVisible = (rows: LineFollowerListItem[], on: boolean) => {
    const friendIds = new Set(
      rows.filter((row) => row.status === "followed").map((row) => row.line_user_id)
    );
    const prev = selectedRef.current;
    if (!on) {
      applySelected(
        prev.filter((item) => !friendIds.has(item.line_user_id)),
        false
      );
      return;
    }
    const next = [...prev];
    let added = false;
    for (const row of rows) {
      if (row.status !== "followed") continue;
      if (next.some((item) => item.line_user_id === row.line_user_id)) continue;
      next.push(toSendTarget(row, targets, audience));
      added = true;
    }
    applySelected(next, added);
  };

  const clearSelected = () => applySelected([], false);

  return (
    <>
      <LineMessagePanel
        followers={targets}
        selected={selected}
        pick={pick}
        pageAudience={audience}
        onToggle={toggleTarget}
        onRemove={(lineUserId) =>
          applySelected(
            selectedRef.current.filter((item) => item.line_user_id !== lineUserId),
            false
          )
        }
        onClear={clearSelected}
      />
      <div className="mb-6 flex gap-2">
        <Link
          href="/admin/line"
          className={`rounded-full px-3 py-1.5 text-sm font-medium ${
            audience === "viewer"
              ? "bg-brand-600 text-white"
              : "bg-gray-100 text-gray-600 hover:bg-gray-200"
          }`}
        >
          会員向け
        </Link>
        <Link
          href="/admin/line?tab=instructor"
          className={`rounded-full px-3 py-1.5 text-sm font-medium ${
            audience === "instructor"
              ? "bg-brand-600 text-white"
              : "bg-gray-100 text-gray-600 hover:bg-gray-200"
          }`}
        >
          講師向け
        </Link>
      </div>
      <LineFollowersList
        title={title}
        description={description}
        linkedLabel={linkedLabel}
        allowBind
        instructors={instructors}
        followers={followers}
        selectedIds={selectedIds}
        onToggle={(row) => toggleTarget(toSendTarget(row, targets, audience))}
        onToggleVisible={setVisible}
        onClear={clearSelected}
      />
    </>
  );
}
