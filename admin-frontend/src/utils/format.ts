export function slugifyVietnamese(input: string): string {
  return input
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function estimateSpeechSeconds(text: string, syllablesPerSec = 3.6): number {
  const words = text
    .trim()
    .split(/\s+/)
    .filter((w) => /[A-Za-zÀ-ỹ0-9]/.test(w));
  if (words.length === 0) return 0;
  return Number((words.length / Math.max(0.5, syllablesPerSec)).toFixed(1));
}
