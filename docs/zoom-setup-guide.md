# Vアカデミー　Zoom設定手順書

プログラムは不要です。Zoomの画面を開いて、下の順にポチポチするだけです。

**パソコンでやってください。** スマホだと見つかりにくいです。

ログイン: https://marketplace.zoom.us/

終わったら、一番下の **返送テンプレート** を埋めて返してください。

---

## これだけ覚えれば大丈夫

講師が Zoom で「参加リンクを発行して配る」必要はなくなります。  
そのために、まず **Server-to-Server OAuth** アプリから次の **3つ** を取ります。

| 取るもの | LINEに貼ってよいか |
|---|---|
| Account ID | よい |
| Client ID | よい |
| Client Secret | **貼らない**（秘密） |

これは **Meeting SDK とは別アプリ** です。混ぜないでください。

- **Server-to-Server OAuth** … サイトが Zoom に「ミーティングを作って」と頼む
- **Meeting SDK** … 受講者がサイトの中から入室する（URLを見せない）

今は先に S2S の3つだけ取ります。Meeting SDK はあとです。

---

## 全体で作るもの

| 順番 | 何を作るか | できあがるもの |
|---|---|---|
| 1 | Marketplace に入る | ログイン画面 |
| 2 | Server-to-Server OAuth アプリを作る | アプリ |
| 3 | 会社名・連絡先を入れる | 有効化に必要 |
| 4 | スコープ（権限）を付ける | ミーティング作成の許可 |
| 5 | アプリを有効化する | 使える状態 |
| 6 | 3つの鍵を控える | Account ID / Client ID / Client Secret |

**作らないもの**

- Meeting SDK（今は作らない。入室用は別アプリ）
- Video SDK
- OAuth（ユーザーが毎回ログインするタイプ）

使う Zoom アカウントは、**研修をホストするアカウント** です。  
別サービスの Zoom アプリを流用しないでください。

---

# 手順1　Marketplace を開く

1. パソコンでこれを開く  
   https://marketplace.zoom.us/
2. **研修をホストする Zoom アカウント** でログインする  
   （別プロダクト用のアカウントなら、いったんログアウトして作り直す）
3. ログインできたら、左下あたりに **Developer（開発）** があるか見る

**Developer が見えないとき**

Zoom の管理者に、次を ON にしてもらいます。

1. Zoom ウェブポータル（https://zoom.us/）に管理者で入る
2. **ユーザー管理 → ロール → ロール設定 → 高度な機能**
3. **Server-to-Server OAuth アプリ** の **表示** と **編集** にチェック

ここまでできたら「できた」と返してください。次はアプリ作成です。

---

# 手順2　Server-to-Server OAuth アプリを作る

1. 左下の **Developer** を押す
2. **Develop** → **Build App**（アプリを作成）
3. 種類は **これだけ** を選ぶ  
   **Server-to-Server OAuth**
4. 次は選ばない  
   Meeting SDK / Video SDK / OAuth / Chatbot
5. アプリ名: `V-Academy`
6. **Create** を押す

すぐ **Account ID / Client ID / Client Secret** が見えます。  
まだコピーしなくて大丈夫です（あとでまとめて控えます）。  
有効化するまで、この鍵は動きません。

---

# 手順3　会社名と連絡先を入れる（有効化に必須）

左メニューの **Information（情報）** を開いて、こう入れる。

| 項目 | 入れる内容 |
|---|---|
| App name | `V-Academy` |
| Short description | `Vアカデミーのライブ研修用。サイトがミーティングを作成し、受講者はサイト内から入室します。` |
| Company name | `vars` |
| Developer name | あなたの名前 |
| Developer email | 届くメールアドレス（Zoomにログインしている人のものでよい） |

名前とメールは **空だと有効化できません**。

イベント購読（Webhook）は **OFF のままでよい** です。

---

# 手順4　スコープ（権限）を付ける

左メニューの **Scopes** を開く。

1. **+ Add Scopes** を押す
2. 検索欄に `meeting` と入れる
3. 次の **2つだけ** にチェックする（新しい名前）

| 入れる | 意味 |
|---|---|
| `meeting:write:meeting:admin` | アカウントのミーティングを作る |
| `meeting:read:meeting:admin` | 作ったミーティングを読む |

画面に古い名前しか出ない場合は、こちらです。

| 古い名前 | 同じ意味 |
|---|---|
| `meeting:write:admin` | 作る |
| `meeting:read:admin` | 読む |

`user` 付き（自分の分だけ）ではなく、**admin** 付きを選んでください。  
ミーティング作成以外の権限は付けないでください。

**Done** を押して保存。

---

# 手順5　アプリを有効化する

左メニューの **Activation** を開く。

1. 赤いエラーが出ていたら、手順3と4の空欄を埋めて戻る
2. **Activate**（有効化）を押す
3. 「有効になりました」と出たら成功

有効化しないと、3つの鍵を持っていても API は動きません。

---

# 手順6　3つの鍵を控える

左メニューの **App Credentials** を開く。

控えるのはこの3つだけです。

| 項目 | LINE |
|---|---|
| Account ID | 貼ってよい |
| Client ID | 貼ってよい |
| Client Secret | **貼らない。チャットに直接送る** |

Client Secret の横に **表示 / コピー** があります。  
一度しか見せないことがあります。控えたら安全な場所に置いてください。

---

## 返送テンプレート

```
Zoom S2S（V-Academy）
Account ID:
Client ID:
Client Secret: （ここには書かない。別途チャットで送る）
アプリ名: V-Academy
種類: Server-to-Server OAuth
有効化: した / していない
ホストする Zoom アカウントのメール:
```

---

## あとでやる（今は不要）

受講者をサイト内から入室させるには、**もう1つ** Meeting SDK アプリが要ります。  
名前の目安は `V-Academy Meeting SDK`。  
取るものは SDK Key と SDK Secret です。S2S の3つとは別物です。
