# Vアカデミー　YouTube保存の設定手順

録画を、`vars.v.akademi@gmail.com` の YouTube へ限定公開で上げるための手順です。  
検索には出ません。

保存用テーブルは、2026年12月28日に本番へ入れ済みです。  
残っているのは、Google の鍵と連携です。

**パソコンでやってください。**

---

## いま終わっていること

- 本番データベースに `youtube_account` と `recording_uploads` がある
- 管理画面の研修管理に、連携用の案内が出る
- 15分ごとのアップロード予約が、本番設定に入っている

## まだ必要なこと

1. Google Cloud で YouTube Data API を有効にする
2. OAuth クライアントを作る
3. 本番の環境変数へ鍵を入れる
4. 管理画面から `vars.v.akademi@gmail.com` で一度許可する

---

## 1. Google Cloud を開く

1. https://console.cloud.google.com/ を開く
2. `vars.v.akademi@gmail.com` でログインする
3. プロジェクトを新規作成する。名前は `vacademy-youtube` でよい

## 2. YouTube Data API を有効にする

1. 左メニューの「APIとサービス」→「ライブラリ」
2. 「YouTube Data API v3」を検索して開く
3. 「有効にする」を押す

## 3. OAuth 同意画面を作る

1. 「APIとサービス」→「OAuth 同意画面」
2. User Type は「外部」
3. アプリ名は `Vアカデミー`
4. サポートメールは `vars.v.akademi@gmail.com`
5. スコープは、あとから次を足す
   - `https://www.googleapis.com/auth/youtube.upload`
   - `https://www.googleapis.com/auth/userinfo.email`
6. テストユーザーに `vars.v.akademi@gmail.com` を入れる
7. 保存する

テストユーザーが入っていないと、許可の途中で「アクセスをブロック: vars-camp.vercel.app は Google の審査プロセスを完了していません」と出ます。審査を出す必要はありません。テストユーザーを足せば、今日の模擬でもつながります。

## 4. OAuth クライアントを作る

1. 「APIとサービス」→「認証情報」→「認証情報を作成」→「OAuth クライアント ID」
2. 種類は「ウェブ アプリケーション」
3. 承認済みのリダイレクト URI に、次を入れる

```
https://vars-camp.vercel.app/api/youtube/callback
```

4. 作成したら、クライアント ID とクライアントシークレットを控える
5. JSON をダウンロードしてもよい

LINE に貼ってよいもの: クライアント ID  
LINE に貼らないもの: クライアントシークレット、JSON ファイル

## 5. 鍵を渡す

クライアント ID とシークレット、または JSON を宇部へ渡す。  
本番へ入れたあと、サイトを出し直す。

## 6. 管理画面で許可する

1. https://vars-camp.vercel.app/admin/seminars を開く
2. 「vars.v.akademi@gmail.com で YouTube を許可する」を押す
3. 同じ Gmail で許可する
4. 「連携中」と出れば完了

別の Gmail ではつながりません。

「アクセスをブロック」と出たら、Google Cloud の OAuth 同意画面を開き、公開ステータスが「テスト」のまま、テストユーザーに `vars.v.akademi@gmail.com` があるか確認します。クライアントを作った Google アカウントで入ってください。

---

## 終わったあとの動き

1. アーカイブ「可能」の講師がライブを終える
2. Zoom のクラウド録画ができる
3. サイトが録画を受け取る
4. YouTube へ限定公開で上がる
5. 講習ページの録画案内が、YouTube に切り替わる

アーカイブ「不可」の講師は、YouTube へ上がりません。
