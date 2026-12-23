import { useState } from 'react';
import {
  CameraIcon,
  CopyIcon,
  EyeIcon,
  GridIcon,
  MicIcon,
  PenToolIcon,
  SafeZoneIcon,
  TerminalIcon,
  XIcon,
} from './Icons';

interface StudioGuideModalProps {
  onClose: () => void;
}

const SVG_PROMPT_TEMPLATE = `Tạo cho tôi 1 file SVG động thuần SMIL (<animate> / <animateTransform>, KHÔNG dùng <script>, KHÔNG dùng CSS @keyframes) phong cách sổ tay kỹ thuật tối giản cho kênh Viet Pantry Lab:
- Khung: viewBox="0 0 580 560" width="580" height="560", nền trong suốt.
- Nét viền: stroke="#2E1E16" độ dày 4-4.5px, bo góc mềm.
- Bảng màu chuẩn: Nâu đậm #2E1E16, Nâu phin #5C3A21, Hổ phách #C68B59, Xanh matcha #6B8E5E, Đỏ đất #B84A39, Kem thẻ #F4ECE0.
- Thời lượng chuyển động chính: 4.5s (fill="freeze" cho mực chất lỏng dâng, repeatCount="indefinite" cho giọt rơi / bọt khí / hơi nóng).
- Nội dung minh họa: [MÔ TẢ MÓN ĂN / THAO TÁC CỦA BẠN, VD: Cắt lớp trứng lòng đào luộc 6 phút trong nồi nước sôi kèm nhãn 6 phút].
Chỉ trả về đúng đoạn mã <svg ...>...</svg>.`;

export function StudioGuideModal({ onClose }: StudioGuideModalProps) {
  const [tab, setTab] = useState<'svg' | 'workflow' | 'icons'>('svg');
  const [copied, setCopied] = useState(false);

  const handleCopyPrompt = async () => {
    try {
      await navigator.clipboard.writeText(SVG_PROMPT_TEMPLATE);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore clipboard permission error
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/35 p-4 backdrop-blur-[1px]"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[640px] overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-gray-100 px-5 py-3">
          <div className="flex items-center gap-3">
            <h2 className="text-sm font-semibold text-gray-900">Hướng dẫn Studio</h2>
            <div className="flex rounded-lg bg-gray-100 p-0.5">
              {(
                [
                  ['svg', 'Thêm SVG động'],
                  ['workflow', 'Quy trình tạo video'],
                  ['icons', 'Chú thích Icon'],
                ] as Array<['svg' | 'workflow' | 'icons', string]>
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setTab(id)}
                  className={`cursor-pointer rounded-md px-2.5 py-1 text-xs font-medium ${
                    tab === id ? 'bg-white text-gray-900 shadow-xs' : 'text-gray-500'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            title="Đóng"
            className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-md text-gray-400 hover:bg-gray-100 hover:text-gray-700"
          >
            <XIcon size={15} />
          </button>
        </div>

        {/* Body */}
        <div className="max-h-[470px] overflow-y-auto p-5 text-xs leading-relaxed text-gray-700">
          {tab === 'svg' && (
            <div className="space-y-4">
              <div className="rounded-xl border border-gray-200 bg-gray-50/70 p-3.5">
                <h3 className="font-semibold text-gray-900">
                  Cách 1 — Chế biến nhanh ngay trong tab SVG (không cần code)
                </h3>
                <ol className="mt-1.5 list-decimal space-y-1 pl-4 text-gray-600">
                  <li>Chọn 1 cảnh bên cột trái, rồi bấm tab <strong>SVG</strong> ở thanh dưới khung xem.</li>
                  <li>Chọn 1 trong 4 khuôn (Nhỏ giọt, Rót tầng, Đun sôi, Cân đo), đổi màu nguyên liệu và nhãn.</li>
                  <li>Bấm <strong>Gắn vào cảnh</strong> để lưu thành file <code>.svg</code> và lắp thẳng vào cảnh đang chọn.</li>
                </ol>
              </div>

              <div className="rounded-xl border border-gray-200 bg-gray-50/70 p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-semibold text-gray-900">
                    Cách 2 — Tự tạo hình mới (món bất kỳ) bằng dán mã SVG SMIL
                  </h3>
                  <button
                    type="button"
                    onClick={() => void handleCopyPrompt()}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-gray-200 bg-white px-2.5 py-1 text-[11px] font-medium text-gray-700 hover:bg-gray-50"
                  >
                    <CopyIcon size={12} />
                    <span>{copied ? 'Đã chép mẫu Prompt' : 'Chép mẫu Prompt'}</span>
                  </button>
                </div>
                <ol className="mt-1.5 list-decimal space-y-1 pl-4 text-gray-600">
                  <li>Bấm <strong>Chép mẫu Prompt</strong> ở trên, đổi dòng <code>[MÔ TẢ MÓN ĂN...]</code> và gửi cho AI để lấy mã <code>&lt;svg&gt;...&lt;/svg&gt;</code>.</li>
                  <li>Mở tab <strong>SVG</strong> -&gt; bấm nút <strong>Dán mã</strong> ở góc trên phải -&gt; dán đoạn <code>&lt;svg&gt;</code> vào xem chạy thử theo từng giây.</li>
                  <li>Đặt tên file rồi bấm <strong>Gắn vào cảnh</strong> (hoặc <strong>Kho</strong> để tái sử dụng cho nhiều tập).</li>
                </ol>
              </div>

              <div className="rounded-xl border border-gray-200 bg-gray-50/70 p-3.5">
                <h3 className="font-semibold text-gray-900">
                  Cách 3 — Vẽ chuyển động tay bằng Friction 1.0.0
                </h3>
                <ul className="mt-1.5 list-disc space-y-1 pl-4 text-gray-600">
                  <li>
                    <strong>SVG động (vector nhẹ):</strong> Xuất <em>Export SVG Animation (SMIL)</em> -&gt; vào tab <strong>Kho -&gt; SVG -&gt; Tải lên</strong>.
                  </li>
                  <li>
                    <strong>Clip / PNG Sequence (hiệu ứng phức tạp):</strong> Xuất <code>.webm</code> (VP9 Alpha nền trong suốt), <code>.mp4</code> hoặc <code>.zip</code> chuỗi PNG -&gt; vào tab <strong>Kho -&gt; Clip -&gt; Tải lên</strong>.
                  </li>
                  <li>
                    <strong>Thêm khuôn mới cố định vào Xưởng SVG (Dev):</strong> Mở file <code>admin-frontend/src/utils/motionSvgBuilder.ts</code> và thêm 1 hàm sinh SVG mới.
                  </li>
                </ul>
              </div>
            </div>
          )}

          {tab === 'workflow' && (
            <div className="space-y-3">
              <div className="rounded-xl border border-gray-200 p-3.5">
                <span className="font-mono-studio text-[11px] font-semibold text-blue-600">BƯỚC 01</span>
                <h3 className="mt-0.5 font-semibold text-gray-900">Lên danh sách cảnh (Cột trái)</h3>
                <p className="mt-1 text-gray-600">
                  Bấm nút <strong>+</strong> để thêm cảnh theo bố cục có hình minh họa. Kéo thả để đổi thứ tự; rê chuột vào thẻ để nhân bản, tạm ẩn hoặc xóa.
                </p>
              </div>

              <div className="rounded-xl border border-gray-200 p-3.5">
                <span className="font-mono-studio text-[11px] font-semibold text-blue-600">BƯỚC 02</span>
                <h3 className="mt-0.5 font-semibold text-gray-900">Nhập chữ &amp; đồ họa (Cột phải)</h3>
                <p className="mt-1 text-gray-600">
                  Cột phải tự đổi ô nhập theo đúng loại cảnh đang chọn. Khung xem trước ở giữa cập nhật tức thì khi bạn gõ. Chuyển sang tab <strong>Toàn tập</strong> để chọn giọng VieNeu-TTS, nhạc nền BGM và bật/tắt phụ đề.
                </p>
              </div>

              <div className="rounded-xl border border-gray-200 p-3.5">
                <span className="font-mono-studio text-[11px] font-semibold text-blue-600">BƯỚC 03</span>
                <h3 className="mt-0.5 font-semibold text-gray-900">Kiểm tra vùng an toàn &amp; Xuất MP4</h3>
                <p className="mt-1 text-gray-600">
                  Bật nút <strong>Safe Zone</strong> và <strong>Đường căn giữa</strong> để chắc chắn chữ không bị nút TikTok/Shorts che. Sau đó bấm <strong>Xuất</strong> (hoặc mũi tên cạnh nút Xuất để chạy lẻ: Chỉ TTS thiếu, Test 6s, Chụp Snapshot).
                </p>
              </div>
            </div>
          )}

          {tab === 'icons' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <div className="flex items-center gap-2.5 rounded-lg border border-gray-200 px-3 py-2">
                  <SafeZoneIcon size={15} className="shrink-0 text-gray-700" />
                  <span>Khung an toàn TikTok / Shorts</span>
                </div>
                <div className="flex items-center gap-2.5 rounded-lg border border-gray-200 px-3 py-2">
                  <GridIcon size={15} className="shrink-0 text-gray-700" />
                  <span>Đường căn giữa khung hình</span>
                </div>
                <div className="flex items-center gap-2.5 rounded-lg border border-gray-200 px-3 py-2">
                  <PenToolIcon size={15} className="shrink-0 text-gray-700" />
                  <span>Xưởng tạo / dán SVG động SMIL</span>
                </div>
                <div className="flex items-center gap-2.5 rounded-lg border border-gray-200 px-3 py-2">
                  <MicIcon size={15} className="shrink-0 text-gray-700" />
                  <span>Tạo lại giọng VieNeu-TTS cho 1 cảnh</span>
                </div>
                <div className="flex items-center gap-2.5 rounded-lg border border-gray-200 px-3 py-2">
                  <EyeIcon size={15} className="shrink-0 text-gray-700" />
                  <span>Bật / Tạm ẩn cảnh khỏi video</span>
                </div>
                <div className="flex items-center gap-2.5 rounded-lg border border-gray-200 px-3 py-2">
                  <CameraIcon size={15} className="shrink-0 text-gray-700" />
                  <span>Chụp ảnh Snapshot kiểm tra</span>
                </div>
                <div className="flex items-center gap-2.5 rounded-lg border border-gray-200 px-3 py-2">
                  <TerminalIcon size={15} className="shrink-0 text-gray-700" />
                  <span>Mở / Đóng khung log kỹ thuật</span>
                </div>
              </div>

              <div className="rounded-xl border border-gray-200 bg-gray-50 p-3">
                <div className="mb-2 font-semibold text-gray-900">3 chấm trạng thái trên mỗi thẻ cảnh</div>
                <div className="flex flex-wrap gap-4 text-xs text-gray-600">
                  <span className="flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full bg-green-600" /> Đã có file giọng TTS
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full bg-blue-600" /> Đã gắn ảnh / đồ họa
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full bg-red-600" /> Thiếu nội dung hoặc cảnh dài &gt;10s
                  </span>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
