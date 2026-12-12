# Video pipeline: từ link Facebook đến NotebookLM và Accelerate Reading

> File này dành cho phiên Claude khác (ví dụ chạy trong VM của người dùng) không thấy cuộc trò chuyện gốc. Đọc kèm `CLAUDE.md` và `docs/PRODUCT.md`.

## 1. Vấn đề cần giải quyết

Người dùng lướt rất nhiều video Facebook (tư duy, học thuật, đời sống, văn hóa, môi trường công sở) và share cho chính mình, nhưng **không tổng hợp và không nhớ được**. Lưu video không phải là học (collector's fallacy). Hệ thống phải làm hai việc tách bạch:

- **Lưu trữ, hỏi đáp, tổng hợp nhiều video theo chủ đề** → NotebookLM (mỗi chủ đề một notebook).
- **Luyện nhớ và trình bày lại** → app Accelerate Reading (Recall → Explain → Check, sau này là flashcard FSRS).

Nguyên tắc khoa học giữ nguyên (xem PRODUCT.md mục 2): trước khi xem bản tóm tắt của AI, người dùng tự viết 2–3 câu "video nói gì, mình áp dụng thế nào" (retrieval practice). AI không được làm thay bước này.

## 2. Kiến trúc đã chốt

```
Link Facebook ──► [máy/VM của người dùng] ──► yt-dlp ──► file mp3/mp4
                        │
                        ├─► Google Drive (thư mục theo chủ đề) ──► NotebookLM (Add source)
                        └─► app Accelerate Reading (Recall, Explain, Check, flashcard)
```

Một script chạy local nhận link, tải về, rồi đẩy sang cả hai nơi.

## 3. Cách đưa file vào NotebookLM (đã chọn A)

| Cách | Trạng thái | Ghi chú |
|---|---|---|
| **A. Google Drive làm cầu nối** | **Mặc định, làm trước** | Upload bằng Drive API (chính thức) vào thư mục theo chủ đề. Trong NotebookLM, người dùng bấm Add source → Google Drive. Còn một thao tác tay. |
| B. Tự điều khiển trình duyệt (Playwright, hồ sơ Chrome đã đăng nhập) | Để sau, chỉ khi một thao tác tay là phiền | Giao diện NotebookLM đổi là hỏng. Có thể bị coi là tự động hóa trái điều khoản của Google. |
| C. Thư viện không chính thức trên GitHub | Chưa kiểm tra | Dùng API không công khai, có thể ngừng bất cứ lúc nào. Chỉ thử nếu A và B không đủ. |
| D. NotebookLM Enterprise API | Chưa kiểm tra | Theo hiểu biết hiện tại chỉ có ở bản doanh nghiệp. Cần xác minh trên tài liệu của Google trước khi kết luận. |

**Cần xác minh khi làm A:** NotebookLM có nhận file mp3 và mp4 từ Drive không; nguồn từ Drive có cần đồng bộ lại thủ công khi file đổi không; giới hạn kích thước và độ dài. Đừng giả định, hãy thử với 2–3 file thật rồi ghi kết quả vào mục 8.

## 4. Lấy video bằng yt-dlp (đã thử, chạy được trên máy người dùng)

```bash
# Chỉ âm thanh (nhẹ, đủ cho video chỉ có người nói)
yt-dlp -x --audio-format mp3 -o "%(title).100B [%(id)s].%(ext)s" "<link>"

# Cả video, 360p (khi có slide, sơ đồ, chữ trên màn hình)
yt-dlp -S "res:360,ext:mp4" -o "%(title).100B [%(id)s].%(ext)s" "<link>"
```

- Link dạng `facebook.com/share/v/...` và `/share/r/...` đều được `yt-dlp` theo redirect sang reel.
- Lỗi đã gặp: tên file quá dài (Linux giới hạn 255 byte) vì tiêu đề Facebook là cả mô tả bài đăng kèm hashtag. Khắc phục bằng `%(title).100B`. Chữ `B` tính theo byte, an toàn cho tiếng Việt có dấu.
- Cần `ffmpeg` để đổi sang mp3. Thiếu thì bỏ `--audio-format mp3`, ra `.m4a`.
- Video riêng tư hoặc cần đăng nhập: thêm `--cookies-from-browser chrome`.
- Facebook thường xuyên đổi cách hoạt động, nên chạy `yt-dlp -U` khi lỗi.
- Phiên cloud của Claude **không tải được** Facebook (mạng bị chặn). Việc tải phải chạy trên máy/VM người dùng.

## 5. Đã có sẵn trong app (nhánh production `claude/reading-ability-app-r384vp`)

- Tab **Video** ở trang chủ: upload file video/âm thanh hoặc dán transcript, kèm link gốc (chỉ để tham khảo, **app không tải gì từ link**).
- `createVideoNote` (`src/app/actions.ts`) và `transcribeMedia` (`src/lib/ai.ts`): gửi file cho model của người dùng, trả về tiêu đề và transcript chia đoạn.
- Phiên video bắt đầu thẳng ở Recall → Explain → Check, **không tính** vào thống kê tốc độ đọc.
- Cột `articles.kind` (`text` | `video`).
- Giới hạn hiện tại: 20 MB ở code; trên Vercel còn bị giới hạn khoảng 4,5 MB mỗi request.
- **Chưa từng chạy với AI thật:** bước chuyển giọng nói thành văn bản bằng Gemini chưa được kiểm thử (môi trường dev không có key). Quiz và nhận xét trên transcript video cũng chưa chạy thật.
- AI phải đi qua `src/lib/ai.ts` với `getUserModel`. DeepSeek không nhận âm thanh; dùng Google Gemini cho bước này.

## 6. Việc cần làm (theo thứ tự)

1. **Script `fb`** (local, ví dụ `scripts/fetch-video.sh` hoặc Node): nhận link, tải bằng `yt-dlp` theo mục 4, nhận tham số chủ đề, in đường dẫn file.
2. **Đẩy lên Google Drive**: OAuth với **quyền hẹp** (scope `drive.file`, chỉ thấy file do chính app tạo), thư mục theo chủ đề, tạo thư mục nếu chưa có. Token lưu ngoài repo, không commit.
3. **Đẩy vào app Accelerate Reading**: cách đơn giản nhất là người dùng upload tay trong tab Video. Muốn tự động thì cần thêm **API token cá nhân** (mỗi người một token, lưu dạng băm, mọi truy cập vẫn lọc theo `userId`). Tách thành một việc riêng, cần thiết kế bảo mật cẩn thận.
4. **Gỡ giới hạn 4,5 MB trên Vercel** (một trong các hướng sau, chưa chọn): nén âm thanh trong trình duyệt trước khi gửi; upload thẳng lên Gemini Files API; hoặc Vercel Blob. Nếu chỉ chạy app local thì bỏ qua.
5. Sửa giao diện ô link trong tab Video: ghi rõ "chỉ để tham khảo, app không tải video từ link", và nếu thiếu file thì hiện hướng dẫn `yt-dlp` thay vì chỉ bắt chọn file.
6. Sau đó: flashcard FSRS từ ý chính (PRODUCT.md giai đoạn 2), và giới hạn số video đưa vào mỗi ngày (gợi ý 3) để tránh lại thành "chất đống".

## 7. Quy tắc an toàn

- VM dùng cho việc này nên **tách riêng**: không đăng nhập ngân hàng, email chính hay mật khẩu cá nhân trong đó.
- Quyền Google chỉ ở mức hẹp nhất cần thiết. Không cấp quyền cho cả tài khoản.
- Không dán mật khẩu, mã khôi phục hay token vào chat. Không commit secret; `.env.local` và token OAuth nằm ngoài git.
- Video Facebook tải về **chỉ để dùng cá nhân**. Không đăng lại lên YouTube hay bất kỳ nơi nào (vi phạm bản quyền, kênh có thể bị xóa).
- Trước khi làm việc không thể hoàn tác hoặc hướng ra ngoài (xóa dữ liệu, push, deploy production, chia sẻ file), hỏi người dùng.
- Giữ nguyên các quy tắc trong `CLAUDE.md`: UI tiếng Anh, `requireUser()`, lọc theo `userId`, không đọc AI key từ biến môi trường.

## 8. Nhật ký thử nghiệm (điền khi làm)

- [ ] NotebookLM nhận mp3 từ Drive?
- [ ] NotebookLM nhận mp4 từ Drive?
- [ ] Gemini chuyển giọng nói tiếng Việt thành văn bản: chất lượng?
- [ ] Giới hạn kích thước và độ dài thực tế của từng bước?
