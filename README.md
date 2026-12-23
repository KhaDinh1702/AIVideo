# Viet Pantry Lab - Programmatic Video Engine & Admin Studio

Hệ thống sản xuất video ngắn định dạng dọc (`1080x1920`, `30fps`) bằng code mã nguồn mở 100% (không dùng Remotion, không gọi API trả phí), kết hợp giao diện quản trị trực quan **Admin Studio**, bộ tổng hợp giọng tiếng Việt cục bộ **VieNeu-TTS** và pipeline render deterministic qua **Playwright + FFmpeg**.

---

## 1. Công nghệ sử dụng trong hệ thống (Tech Stack)

### Frontend & Admin Studio (`admin-frontend/`)
- **React 19** + **TypeScript 5.8**: Giao diện quản trị dạng 3 cột (Storyboard Rail, Live Preview Stage, Dynamic Inspector) kèm thanh Timeline và Terminal Log thời gian thực.
- **Vite 6**: Dev server (`port 5174`), bundler và reverse proxy tới Admin Backend.
- **Tailwind CSS 4** (`@tailwindcss/vite`): Styling UI tối giản, tốc độ cao.
- **Motion SVG Builder**: Công cụ tạo và chỉnh sửa hoạt hình vector chuẩn **SVG SMIL** (`<animate>`, `<animateTransform>`) trực tiếp trên trình duyệt.
- **Vitest 3**: Chạy Unit Tests cho các tiện ích xử lý timeline, scene catalog và SVG builder.

### Video Engine (`video-engine/`)
- **React 19** + **TypeScript 5.8** + **Tailwind CSS 4** + **Vite 6**: Render toàn bộ layout cảnh theo cơ chế frame-deterministic (`window.__setFrame`), đồng bộ 2 chiều với Admin Studio qua `postMessage`.
- **Playwright (Chromium Headless)**: Chụp từng frame ảnh độ phân giải `1080x1920` với độ chính xác tuyệt đối, tự động đợi font, ảnh, SVG SMIL và chuỗi PNG sequence decode hoàn tất trước khi ghi frame.
- **FFmpeg (`libx264`, `aac`, `loudnorm`, `amix`)**: Nhận luồng frame trực tiếp qua `image2pipe`, trộn giọng đọc + nhạc nền BGM (mặc định `-20dB`), chuẩn hóa độ lớn âm thanh `-14 LUFS`, xuất file MP4 chuẩn mạng xã hội (`yuv420p`, `-crf 20`, `-movflags +faststart`).
- **Offline Typography**: Đóng gói sẵn bộ font cục bộ `Be Vietnam Pro` và `JetBrains Mono` trong `video-engine/public/fonts/`.
- **Friction 2D & SMIL Integration**: Hỗ trợ phát hoạt hình SVG SMIL thuần và chuỗi ảnh PNG tách nền (từ Friction 2D hoặc video `.webm`/`.mp4`/`.mov`/`.mkv`).

### Admin Backend (`admin-backend/`)
- **Node.js (>= 20)** + **Express 5** + **TypeScript (`tsx`)**: REST API quản lý kịch bản JSON (`Single Source of Truth`), phục vụ tệp tĩnh (`/out`, `/audio`, `/assets`, `/fonts`) và bản build của Video Engine (`/engine`).
- **Multer**: Upload ảnh minh họa (`.png`, `.jpg`, `.jpeg`, `.webp`), file SVG SMIL (có lọc `<script>` và inline event handlers để đảm bảo an toàn), nhạc nền BGM (`.mp3`, `.wav`), clip Host Intro/Outro và clip Friction 2D.
- **Child Process Job Manager**: Điều phối các tiến trình chạy nền (TTS, Snapshots, Preview, Full Render, Full Pipeline), bóc tách tiến độ theo phần trăm và stream log về giao diện Admin.

### Audio & Media Pipeline (`audio-pipeline/`)
- **Python (>= 3.10)**: Xử lý chuẩn hóa văn bản tiếng Việt, tổng hợp giọng nói, tách frame video và đồng bộ thời lượng JSON.
- **VieNeu-TTS (`vieneu`)**: Thư viện Text-to-Speech tiếng Việt chạy cục bộ (hỗ trợ chọn preset voice, nghe thử giọng, voice cloning bằng `--ref-audio`/`--ref-text`, tự xử lý symlink sang hardlink cho ONNX trên Windows). Có kèm chế độ `--mock` tạo file WAV im lặng theo tốc độ đọc ước tính để kiểm thử offline.
- **faster-whisper** (tùy chọn): Trích xuất timestamp từng từ (`word_timestamps=True`) để chạy phụ đề karaoke chuẩn xác theo giọng đọc.
- **FFmpeg & FFprobe**: Đo thời lượng WAV chính xác, chuẩn hóa sample rate (`48kHz`), trộn SFX tùy chọn và tách frame cho Host Clip / Friction Clip.
- **Pillow** (tùy chọn): Đọc kích thước, kênh alpha của ảnh PNG sequence và sinh khung hình Host Intro placeholder phong cách retro.
- **pytest**: Kiểm thử tự động cho bộ chuẩn hóa văn bản tiếng Việt và pipeline xử lý clip.

---

## 2. Kiến trúc hệ thống và cấu trúc thư mục

| Dịch vụ | Thư mục | Port | Địa chỉ | Vai trò |
| :--- | :--- | :---: | :--- | :--- |
| **Admin Backend + Built Video Engine** | `admin-backend/` | `4000` | `http://127.0.0.1:4000` | REST API, quản lý Job TTS/Render, serve `/engine`, `/assets`, `/audio`, `/out` |
| **Admin Studio Frontend** | `admin-frontend/` | `5174` | `http://127.0.0.1:5174` | Giao diện web soạn kịch bản, xem trước trực tiếp, quản lý kho tài nguyên và xuất MP4 |
| **Video Engine (Dev Mode tùy chọn)** | `video-engine/` | `5173` | `http://127.0.0.1:5173` | Chạy độc lập khi phát triển hoặc chỉnh sửa template React của cảnh |

```text
viet-pantry-lab-video/
├── package.json                    # Scripts điều phối dev, build và test toàn dự án
├── start-studio.ps1                # Script mở nhanh Backend (:4000) + Admin Studio (:5174) trên Windows
├── admin-backend/
│   ├── package.json
│   └── src/
│       ├── config.ts               # Định nghĩa đường dẫn thư mục và port (mặc định 4000)
│       ├── server.ts               # Express 5 REST API, upload Multer, sanitize SVG
│       └── services/
│           ├── episodeService.ts   # CRUD & nhân bản kịch bản JSON
│           └── jobManager.ts       # Kiểm tra môi trường, chạy và theo dõi job TTS/Render
├── admin-frontend/
│   ├── package.json
│   ├── vite.config.ts              # Cấu hình port 5174 và proxy tới :4000
│   └── src/
│       ├── api/client.ts           # HTTP client gọi Admin Backend
│       ├── components/             # TopBar, StoryboardRail, LivePreviewStage, DynamicInspector, TimelineDrawer, MotionSvgBuilder...
│       └── utils/                  # sceneCatalog, motionSvgBuilder, svgEditorUtils, format + unit tests
├── audio-pipeline/
│   ├── requirements.txt
│   ├── text_normalizer.py          # Chuẩn hóa số, đơn vị (°C, ml, g, K) và đếm âm tiết tiếng Việt
│   ├── tts_adapter.py              # Adapter VieNeu-TTS cục bộ + MockTTSAdapter (--mock)
│   ├── generate_audio.py           # Sinh WAV từng cảnh + Host Intro/Outro, ghép episode_full.wav, cập nhật JSON
│   ├── list_voices.py              # Liệt kê danh sách preset voice VieNeu-TTS và tạo file nghe thử
│   ├── prepare_host_clip.py        # Chuyển clip Host (.mp4/.mov/.webm) thành chuỗi ảnh + manifest.json
│   ├── prepare_scene_clip.py       # Chuyển clip Friction 2D / .zip PNG sequence thành frame + manifest.json
│   └── test_*.py                   # Unit tests (pytest)
├── video-engine/
│   ├── package.json
│   ├── render.mjs                  # Playwright Headless + pipe frame trực tiếp vào FFmpeg
│   ├── data/                       # Kịch bản tập JSON mẫu (lab-001-ca-phe-phin.json, lab-002-banhmi.json)
│   ├── public/
│   │   ├── fonts/                  # Be Vietnam Pro & JetBrains Mono cục bộ
│   │   ├── assets/                 # Ảnh minh họa, SVG SMIL, BGM, host/intro_frames
│   │   └── audio/                  # Thư mục chứa file WAV sinh ra (được ignore trong Git)
│   └── src/
│       ├── types.ts                # Kiểu dữ liệu tập phim, cảnh, theme, host bumper
│       ├── lib/                    # easing, timeline, specResolver + unit tests
│       ├── components/             # SpecFrame, SubtitleBox, FrictionSvgLayer, SceneClipLayer, CostBarChart...
│       └── scenes/                 # 9 Universal scenes + 5 chuyên biệt cho Phin Coffee + HostIntroScene
├── desktop-app/                    # Khung mở rộng đóng gói ứng dụng Desktop (assets/icon.png)
└── out/                            # Thành phẩm MP4 và ảnh Snapshots (được ignore trong Git)
```

---

## 3. Yêu cầu môi trường và hướng dẫn cài đặt Dependencies

### Yêu cầu hệ thống
- **Node.js** `>= 20.x` và **npm**
- **Python** `>= 3.10` và **pip**
- **FFmpeg** và **FFprobe** (bản đầy đủ hỗ trợ `libx264`, `aac`, `loudnorm`)

Cài đặt FFmpeg:
- **Windows (PowerShell):**
  ```powershell
  winget install -e --id Gyan.FFmpeg
  ```
- **macOS (Homebrew):**
  ```bash
  brew install ffmpeg
  ```
- **Ubuntu / Debian:**
  ```bash
  sudo apt update && sudo apt install -y ffmpeg
  ```

Kiểm tra nhanh môi trường:
```powershell
node -v
python --version
ffmpeg -version
ffprobe -version
```

### Bước 1: Clone mã nguồn
```powershell
git clone https://github.com/KhaDinh1702/AIVideo.git
cd AIVideo
```

### Bước 2: Cài đặt Node.js dependencies cho 3 module
```powershell
npm --prefix admin-backend install
npm --prefix admin-frontend install
npm --prefix video-engine install
```

### Bước 3: Cài đặt Chromium cho Playwright
```powershell
cd video-engine
npx playwright install chromium
cd ..
```

### Bước 4: Build Video Engine lần đầu cho Admin Studio
Admin Backend phục vụ khung Live Preview qua đường dẫn `/engine` lấy từ `video-engine/dist`. Cần build một lần trước khi mở Studio (và build lại sau mỗi lần chỉnh sửa mã nguồn trong `video-engine/src`):
```powershell
npm --prefix video-engine run build
```

### Bước 5: Cài đặt Python dependencies cho Audio Pipeline
Chế độ `--mock` chỉ sử dụng thư viện chuẩn của Python `3.10+`. Để chạy kiểm thử và sử dụng đầy đủ tính năng giọng đọc thật, cài đặt các gói sau (khuyến nghị dùng virtual environment `.venv` nếu muốn cô lập môi trường):

```powershell
# 1. Cài đặt công cụ kiểm thử cơ bản
pip install -r audio-pipeline/requirements.txt

# 2. (Tùy chọn - khuyến nghị khi xuất bản) Cài VieNeu-TTS cho giọng đọc tiếng Việt thật
pip install vieneu

# 3. (Tùy chọn) Cài faster-whisper để trích xuất word-level timestamps cho phụ đề karaoke
pip install faster-whisper

# 4. (Tùy chọn) Cài Pillow để đọc kích thước/alpha của PNG sequence và sinh host placeholder
pip install pillow
```

> **Lưu ý pháp lý trước khi bật kiếm tiền (Monetization):**
> Kiểm tra kỹ tệp `LICENSE` của kho mã nguồn **VieNeu-TTS** (`https://github.com/pnnbao97/VieNeu-TTS`) và các model weights / voice presets đi kèm trước khi sử dụng âm thanh tạo ra cho mục đích thương mại trên TikTok, YouTube Shorts hoặc Reels.

---

## 4. Hướng dẫn sử dụng

### Cách 1: Sử dụng qua giao diện Admin Studio (Khuyến nghị)

#### Khởi chạy nhanh bằng 1 lệnh trên Windows PowerShell
```powershell
.\start-studio.ps1
```
Script sẽ tự động mở 2 cửa sổ PowerShell cho **Admin Backend (`:4000`)** và **Admin Frontend (`:5174`)**, sau đó mở trình duyệt tại `http://127.0.0.1:5174`.

#### Khởi chạy thủ công (Windows / macOS / Linux)
Mở 2 terminal từ thư mục gốc dự án:
```powershell
# Terminal 1 - Admin Backend (port 4000, cần chạy trước)
npm run dev:backend

# Terminal 2 - Admin Studio Frontend (port 5174)
npm run dev:admin
```

*(Tùy chọn)* Nếu đang phát triển trực tiếp các template trong `video-engine/`, chạy thêm terminal thứ 3 để mở chế độ dev có Hot Reload tại `http://127.0.0.1:5173`:
```powershell
npm run dev:engine
```

#### Quy trình tạo 1 tập video trên Admin Studio
1. **Tạo hoặc nhân bản tập:** Chọn tập ở thanh TopBar hoặc nhấn tạo mới / nhân bản từ tập mẫu (`lab-001-ca-phe-phin`, `lab-002-banhmi`).
2. **Xây dựng danh sách cảnh (Cột trái - Storyboard Rail):**
   - Nhấn `+` để chọn từ **14 bố cục cảnh** (9 template đa năng dùng cho mọi chủ đề: `title-hero`, `checklist`, `compare`, `step-card`, `metric-gauge`, `timer-step`, `showcase`, `friction-motion`, `summary-card`; và 5 template chuyên biệt cho cà phê phin: `hook`, `dose-grind`, `temperature`, `bloom`, `extraction`).
   - Kéo thả để sắp xếp thứ tự, nhân bản, tạm ẩn hoặc xóa cảnh.
   - Theo dõi 3 chấm trạng thái trên mỗi thẻ cảnh: Xanh lá (đã có file giọng TTS), Xanh dương (đã gắn ảnh/đồ họa), Đỏ (thiếu nội dung hoặc thời lượng cảnh > 10s).
3. **Biên tập nội dung và đồ họa (Cột phải - Dynamic Inspector):**
   - Nhập phụ đề (`displayText`), lời đọc (`ttsText`), các thông số hiển thị theo đúng loại cảnh. Khung xem trước ở giữa tự động cập nhật theo thời gian thực.
   - Chuyển sang tab **Toàn tập** để chọn chủ đề màu (`grid-cream`, `clean-paper`, `dark-studio`), chọn giọng VieNeu-TTS và nghe thử trực tiếp, tải lên nhạc nền BGM (`.mp3`/`.wav`), cấu hình âm lượng BGM và Host Intro.
4. **Thêm ảnh minh họa, SVG động hoặc Clip Friction 2D (Khung giữa):**
   - Tab **Xem trực tiếp**: Bật/tắt khung **Safe Zone** (vùng an toàn TikTok/Shorts) và **Đường căn giữa** để kiểm tra bố cục.
   - Tab **SVG**: Dùng 4 khuôn đồ họa động có sẵn hoặc dán mã `<svg>` thuần SMIL để xem trước và gắn vào cảnh.
   - Tab **Kho**: Tải lên ảnh (`.png`, `.jpg`, `.webp`), file vector động `.svg` hoặc clip hoạt hình Friction 2D (`.mp4`, `.webm`, `.mov`, `.mkv`, `.zip` PNG sequence).
5. **Lưu và Xuất thành phẩm:**
   - Nhấn **Lưu** để ghi kịch bản JSON.
   - Nhấn **Xuất** để chạy trọn gói pipeline (Sinh Audio + đồng bộ JSON + Render Full MP4), hoặc mở menu phụ cạnh nút Xuất để chạy lẻ: **Chỉ sinh TTS còn thiếu**, **Chụp Snapshots**, **Render Preview 6 giây**, hoặc **Render Full MP4**.
   - Theo dõi tiến độ và log trực tiếp ở thanh dưới cùng, sau đó chuyển sang tab **MP4** để xem và tải video tại `out/<episode-id>.mp4`.

---

### Cách 2: Chạy trực tiếp qua dòng lệnh (CLI)

#### Bước 1: Tạo âm thanh và đồng bộ timeline JSON
**Chế độ kiểm thử nhanh offline (`--mock`):**
```powershell
cd audio-pipeline
python generate_audio.py --episode ../video-engine/data/lab-001-ca-phe-phin.json --mock
```

**Chế độ giọng đọc thật `VieNeu-TTS`:**
```powershell
cd audio-pipeline

# Xem danh sách preset voice có sẵn
python list_voices.py

# Sinh âm thanh toàn bộ tập kèm căn chữ karaoke bằng faster-whisper
python generate_audio.py --episode ../video-engine/data/lab-001-ca-phe-phin.json --voice Tuyen --whisper

# Chỉ sinh lại các cảnh chưa có WAV hoặc vừa sửa lời đọc
python generate_audio.py --episode ../video-engine/data/lab-001-ca-phe-phin.json --missing-only --whisper

# Chỉ sinh lại 1 cảnh cụ thể (hoặc host-intro / host-outro)
python generate_audio.py --episode ../video-engine/data/lab-001-ca-phe-phin.json --scene-id scene-01-hook

# Clone giọng từ file WAV mẫu
python generate_audio.py --episode ../video-engine/data/lab-001-ca-phe-phin.json --ref-audio path/to/ref.wav --ref-text "Nội dung đọc trong file mẫu"
```

#### Bước 2: Chụp Snapshots, Render Preview hoặc Render Full MP4
```powershell
cd video-engine

# Chụp ảnh tĩnh kiểm tra từng cảnh -> out/snapshots/
npm run render:snapshots
# Hoặc chỉ định tập cụ thể:
node render.mjs --episode lab-002-banhmi --snapshots

# Render nhanh 6 giây đầu (có thể đổi bằng --preview-seconds)
npm run render:preview
node render.mjs --episode lab-002-banhmi --preview --preview-seconds 8

# Render video đầy đủ (1080x1920, 30fps, H.264 + AAC 192k, -14 LUFS) -> out/<episode-id>.mp4
npm run render
node render.mjs --episode lab-002-banhmi
```

---

### Tính năng mở rộng qua CLI

#### Thay clip nhân vật mở đầu / kết thúc (`Host Intro / Outro`)
Dự án đi kèm chuỗi frame placeholder phong cách retro tại `video-engine/public/assets/host/intro_frames/`. Khi có clip quay thật (`.mp4`, `.mov`, `.webm`, `.mkv`), chạy lệnh sau (hoặc tải trực tiếp từ Admin Studio):
```powershell
cd audio-pipeline
python prepare_host_clip.py --input "DUONG_DAN\intro_host.mp4" --slot intro --fit box4x3 --max-sec 5.0
```
- `--fit box4x3`: Khung `1080x810` chuyển cảnh mở rộng sang nền giấy kẻ ô.
- `--fit crop`: Phủ kín khung dọc `1080x1920`.
- Audio gốc của clip luôn bị loại bỏ (`-an`) để ưu tiên lời đọc động của từng tập.

#### Chuyển đổi clip Friction 2D thành chuỗi PNG deterministic
```powershell
cd audio-pipeline
python prepare_scene_clip.py --input "DUONG_DAN\motion.webm" --clip-id phin-drip --fit contain --max-sec 12.0
```
Hỗ trợ đầu vào `.mp4`, `.webm` (giữ kênh alpha trong suốt), `.mov`, `.mkv` hoặc tệp `.zip` chứa chuỗi ảnh `.png`.

#### Mở rộng song ngữ (Việt - Anh)
Cấu trúc kịch bản JSON hỗ trợ sẵn `supportedLangs: ["vi", "en"]` và khối `translations.en` ở cấp độ tập và từng cảnh để tái sử dụng toàn bộ đồ họa cho phiên bản tiếng Anh.

---

## 5. Kiểm thử và Build (Testing & Build)

Chạy toàn bộ Unit Tests và kiểm tra kiểu dữ liệu (TypeScript) từ thư mục gốc:
```powershell
# Chạy toàn bộ test Vitest (admin-backend, admin-frontend, video-engine)
npm run test:all

# Typecheck admin-backend và build admin-frontend + video-engine
npm run build:all

# Chạy Unit Tests cho audio-pipeline (Python)
cd audio-pipeline
pytest
```

---

## 6. Tham khảo nhanh REST API (`admin-backend`)

Base URL: `http://127.0.0.1:4000`

| Method | Endpoint | Chức năng |
| :--- | :--- | :--- |
| `GET` | `/api/health` | Kiểm tra phiên bản Node, Python, FFmpeg, FFprobe, `vieneu`, `faster-whisper` và số lượng tài nguyên |
| `GET` / `POST` | `/api/episodes` | Liệt kê danh sách tập / Tạo tập kịch bản mới |
| `GET` / `PUT` / `DELETE` | `/api/episodes/:id` | Đọc / Lưu / Xóa kịch bản JSON của tập |
| `POST` | `/api/episodes/:id/duplicate` | Nhân bản một tập hiện có sang mã tập mới |
| `GET` | `/api/episodes/:id/audio-status` | Kiểm tra trạng thái sẵn sàng file WAV của từng cảnh và Host Intro |
| `GET` / `POST` | `/api/voices` & `/api/voices/preview` | Lấy danh sách preset voice VieNeu-TTS và tạo file nghe thử |
| `GET` / `POST` / `DELETE` | `/api/assets`, `/api/assets/upload`, `/api/assets/:name` | Quản lý ảnh minh họa, file SVG SMIL và nhạc nền BGM |
| `GET` / `POST` / `DELETE` | `/api/scene-clips`, `/api/scene-clips/upload`, `/api/scene-clips/:clipId` | Quản lý chuỗi frame Friction 2D |
| `GET` / `POST` | `/api/host-clips`, `/api/host-clips/:slot` | Kiểm tra và tải lên clip Host Intro / Outro |
| `GET` / `POST` | `/api/jobs`, `/api/jobs/audio`, `/api/jobs/render`, `/api/jobs/pipeline`, `/api/jobs/:jobId/cancel` | Khởi chạy, theo dõi tiến độ/log và hủy các job chạy nền |
