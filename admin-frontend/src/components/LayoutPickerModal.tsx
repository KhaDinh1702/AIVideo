import { useState } from 'react';
import type { SceneType } from '../types';
import { LAYOUT_CATALOG } from '../utils/sceneCatalog';
import { LayoutMiniThumb } from './LayoutMiniThumb';
import { XIcon } from './Icons';

interface LayoutPickerModalProps {
  onSelect: (type: SceneType) => void;
  onClose: () => void;
}

export function LayoutPickerModal({ onSelect, onClose }: LayoutPickerModalProps) {
  const [tab, setTab] = useState<'universal' | 'phin'>('universal');
  const items = LAYOUT_CATALOG.filter((item) => item.group === tab);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/35 p-4 backdrop-blur-[1px]"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[620px] overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-gray-100 px-5 py-3">
          <div className="flex items-center gap-3">
            <h3 className="text-sm font-semibold text-gray-900">Chọn bố cục</h3>
            <div className="flex rounded-lg bg-gray-100 p-0.5">
              <button
                type="button"
                onClick={() => setTab('universal')}
                className={`cursor-pointer rounded-md px-2.5 py-1 text-xs font-medium ${
                  tab === 'universal' ? 'bg-white text-gray-900 shadow-xs' : 'text-gray-500'
                }`}
              >
                Đa năng
              </button>
              <button
                type="button"
                onClick={() => setTab('phin')}
                className={`cursor-pointer rounded-md px-2.5 py-1 text-xs font-medium ${
                  tab === 'phin' ? 'bg-white text-gray-900 shadow-xs' : 'text-gray-500'
                }`}
              >
                Phin SVG
              </button>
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

        <div className="grid max-h-[420px] grid-cols-1 gap-2 overflow-y-auto p-4 sm:grid-cols-2">
          {items.map((item) => (
            <button
              key={item.type}
              type="button"
              onClick={() => onSelect(item.type)}
              className="group flex cursor-pointer items-center gap-3 rounded-xl border border-gray-200 bg-white p-2.5 text-left transition-colors hover:border-blue-500 hover:bg-blue-50/30"
            >
              <LayoutMiniThumb type={item.type} className="h-14 w-10" />
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <span className="truncate text-xs font-semibold text-gray-900">{item.name}</span>
                  <span className="rounded bg-gray-100 px-1.5 py-0.5 text-[10px] font-medium text-gray-500">
                    {item.shortTag}
                  </span>
                </div>
                <p className="mt-0.5 line-clamp-2 text-[11px] text-gray-500">{item.description}</p>
              </div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
