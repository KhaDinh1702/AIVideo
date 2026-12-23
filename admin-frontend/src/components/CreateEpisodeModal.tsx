import { useState } from 'react';
import { slugifyVietnamese } from '../utils/format';
import { XIcon } from './Icons';

interface CreateEpisodeModalProps {
  mode: 'create' | 'duplicate';
  sourceTitle?: string;
  nextEpisodeNumber: number;
  onClose: () => void;
  onSubmit: (payload: { id: string; labCode: string; title: string; series: string }) => Promise<void>;
}

const INPUT_CLS =
  'w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs text-gray-900 focus:border-blue-500 focus:outline-none';

export function CreateEpisodeModal({
  mode,
  sourceTitle,
  nextEpisodeNumber,
  onClose,
  onSubmit,
}: CreateEpisodeModalProps) {
  const padded = String(nextEpisodeNumber).padStart(3, '0');
  const [labCode, setLabCode] = useState(`LAB #${padded}`);
  const [title, setTitle] = useState(
    mode === 'duplicate' && sourceTitle ? `${sourceTitle} (Bản 2)` : '',
  );
  const [series, setSeries] = useState('STUDIO');
  const [customId, setCustomId] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const computedId =
    customId.trim() ||
    slugifyVietnamese(`${labCode.replace('#', '')}-${title || 'tap-moi'}`);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setError('Vui lòng nhập tiêu đề.');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await onSubmit({
        id: computedId,
        labCode: labCode.trim() || `LAB #${padded}`,
        title: title.trim(),
        series: series.trim() || 'STUDIO',
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể tạo tập.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/35 p-4 backdrop-blur-[1px]"
      onClick={onClose}
    >
      <div
        className="w-full max-w-sm rounded-2xl border border-gray-200 bg-white p-5 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-gray-100 pb-3">
          <h2 className="text-sm font-semibold text-gray-900">
            {mode === 'duplicate' ? 'Nhân bản tập' : 'Tạo tập mới'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            title="Đóng"
            className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-md text-gray-400 hover:bg-gray-100 hover:text-gray-700"
          >
            <XIcon size={14} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 flex flex-col gap-3">
          <div className="grid grid-cols-2 gap-2">
            <input
              type="text"
              placeholder="Mã tập"
              value={labCode}
              onChange={(e) => setLabCode(e.target.value)}
              className={`${INPUT_CLS} font-mono-studio`}
            />
            <input
              type="text"
              placeholder="Series"
              value={series}
              onChange={(e) => setSeries(e.target.value)}
              className={`${INPUT_CLS} font-mono-studio`}
            />
          </div>

          <input
            type="text"
            placeholder="Tiêu đề video..."
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className={`${INPUT_CLS} font-medium`}
            autoFocus
          />

          <div>
            <input
              type="text"
              placeholder={computedId}
              value={customId}
              onChange={(e) => setCustomId(e.target.value)}
              className={`${INPUT_CLS} font-mono-studio`}
            />
            <span className="font-mono-studio mt-1 block text-[10px] text-gray-400">
              out/{computedId}.mp4
            </span>
          </div>

          {error && (
            <div className="rounded-lg bg-red-50 px-3 py-2 text-xs text-red-600">{error}</div>
          )}

          <div className="mt-1 flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="cursor-pointer rounded-lg border border-gray-200 px-3 py-1.5 text-xs font-medium text-gray-600 hover:bg-gray-50"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="cursor-pointer rounded-lg bg-zinc-900 px-4 py-1.5 text-xs font-medium text-white hover:bg-zinc-700 disabled:opacity-50"
            >
              {submitting ? '...' : mode === 'duplicate' ? 'Nhân bản' : 'Tạo'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
