export type LineBindChoice = {
  lineUserId: string;
  displayName: string | null;
  status: "followed" | "unfollowed";
  tiedToId: string | null;
  tiedToName: string | null;
};

export type ProfileBindChoice = {
  id: string;
  fullName: string | null;
  email: string | null;
  hasLine: boolean;
};

export function lineBindLabel(choice: LineBindChoice): string {
  const name = choice.displayName?.trim() || "（名前なし）";
  const state = choice.status === "followed" ? "友だち" : "ブロック";
  const tied = choice.tiedToName ? `・${choice.tiedToName}に結び済み` : "";
  return `${name}（${state}${tied}）`;
}

export function overwriteConfirm(input: {
  profileName: string | null;
  profileHasLine: boolean;
  tiedToSomeoneElse: boolean;
  tiedToName: string | null;
}): string | null {
  const messages: string[] = [];
  if (input.tiedToSomeoneElse) {
    messages.push(`このLINEは「${input.tiedToName || "別の会員"}」に結びついています`);
  }
  if (input.profileHasLine) {
    messages.push(`${input.profileName || "この会員"}には既にLINEの結びつきがあります`);
  }
  if (messages.length === 0) return null;
  return `${messages.join("。")}。上書きして結びますか？`;
}

export function sortLineChoices(choices: LineBindChoice[]): LineBindChoice[] {
  return [...choices].sort((a, b) => {
    if (a.status !== b.status) return a.status === "followed" ? -1 : 1;
    return (a.displayName || "").localeCompare(b.displayName || "", "ja");
  });
}
