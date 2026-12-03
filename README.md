# Flashcard English Master

## 概要

英語の語彙学習Webアプリです。自分の英語学習のために開発しました。間隔反復（SRS）による復習管理と3Dフリップカードで、効率よく単語を覚えられるようにしています。PWA対応でオフラインでも動作し、スマートフォンにインストールできます。

- **デモ: https://english-flashcard-app-six.vercel.app**
- GitHub Pages: https://nghiamarzc05-hue.github.io/english-flashcard-app/

### 機能

- 間隔反復（SRS）による復習スケジュール管理
- 3Dフリップカード（品詞・IPA発音記号の表示、英米発音の切替読み上げ）
- 練習モード: 穴埋め / 聞き取り入力 / 60秒スピードマッチ / 4択クイズ
- 学習ストリークと進捗管理、ダークモード
- 学習データのJSONバックアップ・復元
- 全17グループ・85の語彙デッキ（約3,400語）を収録

### 使用技術

- HTML / CSS / Vanilla JavaScript（フレームワーク不使用、ビルド不要）
- Web Speech API（音声読み上げ）
- PWA（Service Worker / Manifest）によるオフライン対応とインストール
- LocalStorage（学習データの保存）

---

## Giới thiệu (Tiếng Việt)

Web app học từ vựng tiếng Anh, chạy offline 100%, cài được lên điện thoại như app thật. Học bằng flashcard lật 3D, ôn tập theo phương pháp lặp lại ngắt quãng (SRS) để nhớ lâu.

### Tính năng

- Ôn tập theo SRS (lên lịch lặp lại dựa trên mức độ thuộc)
- Thẻ lật 3D, hiển thị loại từ và phiên âm IPA, nghe phát âm Anh-Anh / Anh-Mỹ
- Các chế độ luyện tập: điền từ, nghe và gõ lại, Speed Match 60 giây, trắc nghiệm 4 lựa chọn
- Chuỗi ngày học (streak) và theo dõi tiến độ, chế độ tối
- Sao lưu / khôi phục dữ liệu học bằng file JSON
- 17 nhóm, 85 bộ từ vựng (khoảng 3.400 mục từ) có sẵn

### Công nghệ

| Công nghệ | Dùng cho |
| --- | --- |
| HTML5 / CSS3 | Giao diện |
| Vanilla JavaScript | Logic của app (không framework, không build) |
| Web Speech API | Đọc phát âm |
| Service Worker + PWA Manifest | Chạy offline, cài thành app |
| LocalStorage | Lưu dữ liệu học |

### Cách chạy

```bash
git clone https://github.com/nghiamarzc05-hue/english-flashcard-app.git
```

Mở `index.html` trong trình duyệt, hoặc chạy bằng Live Server trên VS Code.

Cài lên điện thoại: mở web bằng Chrome → **Add to Home Screen**.

### Cấu trúc project

```
├── index.html      Giao diện chính
├── styles.css      Toàn bộ CSS
├── app.js          Logic chính của app
├── group_1.js      Các bộ từ vựng (group_1 → group_15, ở thư mục gốc)
├── ...
├── group_15.js
├── data/
│   ├── group_16.js
│   └── group_17.js
├── manifest.json   Cấu hình PWA
└── sw.js           Service Worker (offline)
```

### Tác giả

Tran Le Hieu Nghia — sinh viên khoa Web/App, 早稲田文理専門学校 (2028年卒）.
