"use client";

import { useState } from "react";
import { resolveAdminZoomJoin } from "@/lib/zoom-join-link";

function CopyChip({ text, idleLabel }: { text: string; idleLabel: string }) {
  const [label, setLabel] = useState(idleLabel);

  return (
    <button
      type="button"
      className="shrink-0 rounded border border-gray-200 bg-white px-1.5 py-0.5 text-[10px] font-medium text-gray-600 hover:bg-gray-50"
      onClick={async (event) => {
        event.preventDefault();
        event.stopPropagation();
        try {
          await navigator.clipboard.writeText(text);
          setLabel("コピー済");
        } catch {
          setLabel("失敗");
        }
        window.setTimeout(() => setLabel(idleLabel), 1500);
      }}
    >
      {label}
    </button>
  );
}

export function AdminZoomJoin({
  zoomUrl,
  zoomMeetingId,
  zoomPasscode,
  seminarType,
}: {
  zoomUrl: string | null;
  zoomMeetingId: string | null;
  zoomPasscode: string | null;
  seminarType?: string | null;
}) {
  const link = resolveAdminZoomJoin({
    zoom_url: zoomUrl,
    zoom_meeting_id: zoomMeetingId,
    zoom_passcode: zoomPasscode,
  });

  if (!link) {
    if (seminarType && seminarType !== "realtime") {
      return <span className="text-xs text-gray-400">—</span>;
    }
    return <span className="text-xs text-gray-500">未作成</span>;
  }

  return (
    <div className="flex max-w-xs flex-wrap items-center gap-x-2 gap-y-1">
      <a
        href={link.url}
        target="_blank"
        rel="noopener noreferrer"
        title={link.url}
        className="break-all font-mono text-[11px] leading-snug text-brand-600 underline"
        onClick={(event) => event.stopPropagation()}
      >
        {link.url}
      </a>
      <CopyChip text={link.url} idleLabel="URL" />
      {link.passcode && (
        <>
          <span className="text-xs text-gray-600">
            パスコード <span className="font-mono">{link.passcode}</span>
          </span>
          <CopyChip text={link.passcode} idleLabel="コピー" />
        </>
      )}
    </div>
  );
}
