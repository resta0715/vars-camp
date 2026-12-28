export const FAQ_MENU_TEXT =
  "よくあるご質問です。見たい項目を選んでください。";

export const FAQ_QUICK_REPLIES = [
  { label: "料金", text: "料金" },
  { label: "入り方", text: "入り方" },
  { label: "解約", text: "解約" },
  { label: "ログイン", text: "ログイン" },
  { label: "講師に相談", text: "講師に相談" },
] as const;

export const FAQ_REPLIES: Record<"pricing" | "join" | "cancel" | "login", string> = {
  pricing:
    "【料金】\n" +
    "・月払い 3,300円（税込）／月\n" +
    "・年払い 33,000円（税込）／年\n" +
    "・OPEN特別 22,000円（税込）／初年度\n" +
    "・単発視聴 2,200円（税込）／回\n\n" +
    "2027年2月までは、どのプランも単発参加も無料です。月払いは2027年3月から課金。年払いは今回2ヶ月分が無料のため、初回課金は2027年3月です。OPEN特別は2027年3月〜2月末の1年分です（2年目から33,000円）。\n\n" +
    "年払いとOPENは自動更新です。プラン変更・解約は満期の前月まで。くわしくは料金ページを開いてください。\n" +
    "https://vars-camp.vercel.app/pricing",
  join:
    "【入り方】\n" +
    "1. この公式LINEを友だち追加（いま追加済みです）\n" +
    "2. 下のリンクから LINE または Google で登録\n" +
    "3. 氏名・サロン名・電話を入れる\n" +
    "4. 料金ページでプランを選んで決済\n" +
    "5. マイページと「セミナー日程」から講習に申し込む\n\n" +
    "登録：https://vars-camp.vercel.app/auth/salon?mode=signup\n" +
    "料金：https://vars-camp.vercel.app/pricing\n" +
    "日程：https://vars-camp.vercel.app/schedule\n\n" +
    "講師として登壇する方は、このトークに「講師登録」と送ってください。届いたページから申し込みます。",
  cancel:
    "【解約】\n" +
    "解約はマイページのお支払い管理からできます。LINEのトークでは解約できません。\n\n" +
    "・月払い：手続きした月の満了までは視聴できます\n" +
    "・年払い・OPEN：満期の前月までに手続き。期限を過ぎると次の1年分が更新されます\n" +
    "・2027年2月までの無料期間中に解約すれば、請求は発生しません\n\n" +
    "マイページ：https://vars-camp.vercel.app/dashboard",
  login:
    "【ログイン】\n" +
    "マイページはこちらです。Google または LINE で入れてください。\n" +
    "https://vars-camp.vercel.app/auth/login\n\n" +
    "入れないときは、LINEアプリ内ではなく Safari や Chrome で開いてみてください。登録したときと同じ方法（Google か LINE）を選んでください。\n\n" +
    "それでも入れない場合は「ログインできない」と送ってください。運営が確認します。",
};

export function matchFaqTopic(
  text: string
): keyof typeof FAQ_REPLIES | "menu" | "ask_instructor" | null {
  const t = text.replace(/\s+/g, "");
  if (/講師に相談|講師を選|講師に聞/.test(t)) return "ask_instructor";
  if (/料金|価格|プラン|会費|いくら/.test(t)) return "pricing";
  if (/入り方|登録|始め|はじめ|会員にな/.test(t)) return "join";
  if (/解約|退会|やめ|キャンセル/.test(t)) return "cancel";
  if (/ログイン|入れない|サインイン/.test(t)) return "login";
  if (/Q＆A|Q&A|よくある|問い合わせ|ヘルプ|質問/.test(t)) return "menu";
  return null;
}
