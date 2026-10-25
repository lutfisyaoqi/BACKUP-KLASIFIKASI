import React, { useState } from 'react';

function DatasetImage({ item }) {
  const [failed, setFailed] = useState(false);
  const imageUrl = item.dataset_gallery?.[0] || item.thumbnail || item.image_url;

  if (!imageUrl || failed) {
    return (
      <div className="flex h-full items-center justify-center px-4 text-center text-sm text-songket-text-secondary">
        Belum ada gambar
      </div>
    );
  }

  return (
    <img
      src={imageUrl}
      alt={item.name || item.label || 'Songket'}
      className="h-full w-full object-cover"
      onError={() => setFailed(true)}
    />
  );
}

export default function ExplorerList({ items = [], onEdit, onDelete }) {
  return (
    <div className="grid grid-cols-1 gap-6 md:grid-cols-2 md:gap-7 lg:grid-cols-3">
      {items.map(item => (
        <div key={item.id || item.slug || item.name} className="flex h-full min-h-[360px] flex-col overflow-hidden rounded-2xl border border-songket-border bg-white shadow-soft">
          <div className="aspect-[16/10] w-full overflow-hidden bg-songket-cream">
            <DatasetImage item={item} />
          </div>
          <div className="flex flex-1 flex-col p-5">
            <h3 className="line-clamp-2 min-h-[3.5rem] text-lg font-bold text-songket-text-primary">{item.name || item.label || 'Tanpa nama'}</h3>
            <p className="mt-1 truncate text-sm text-songket-text-secondary">{item.origin || 'Asal belum tersedia'}</p>
            <div className="mt-auto flex gap-3 pt-5">
              <button onClick={() => onEdit(item)} className="btn btn-sm flex-1">Edit</button>
              <button onClick={() => onDelete(item)} className="btn btn-sm btn-danger flex-1">Hapus</button>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
