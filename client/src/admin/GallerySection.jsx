import React, { useState, useCallback } from 'react';
import {
  DndContext,
  closestCenter,
  PointerSensor,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import {
  SortableContext,
  useSortable,
  rectSortingStrategy,
  arrayMove,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { adminApi } from './api.js';
import { toast } from './components.jsx';
import { SERVER_ORIGIN, imageUrl } from '../config/api.js';

const LAYOUTS = ['full', 'half', 'wide'];

function SortableGalleryItem({ item, onChange, onDelete }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: item.id,
  });
  const style = { transform: CSS.Transform.toString(transform), transition };
  const src = item.url ? imageUrl(item.url) : null;
  const aspectH = src ? Math.round((160 / (item.aspect || 1))) : 90;

  return (
    <div ref={setNodeRef} style={style} className={`gallery-item${isDragging ? ' dragging' : ''}`}>
      <span className="gallery-item-drag" {...attributes} {...listeners}>⠿</span>
      <button className="gallery-item-del" onClick={() => onDelete(item.id)}>×</button>
      {src ? (
        <img
          className="gallery-item-img"
          src={src}
          alt={item.alt}
          style={{ height: `${Math.min(Math.max(aspectH, 60), 160)}px` }}
        />
      ) : (
        <div className="gallery-item-img" style={{ height: 90 }} />
      )}
      {item.uploading && (
        <div className="upload-progress">
          <div className="upload-progress-bar" style={{ width: `${item.progress || 0}%` }} />
        </div>
      )}
      <div className="gallery-item-controls">
        <select
          value={item.layout || 'full'}
          onChange={(e) => onChange(item.id, { layout: e.target.value })}
        >
          {LAYOUTS.map((l) => <option key={l} value={l}>{l}</option>)}
        </select>
        <input
          type="text"
          placeholder="Alt text"
          value={item.alt || ''}
          onChange={(e) => onChange(item.id, { alt: e.target.value })}
        />
      </div>
    </div>
  );
}

export default function GallerySection({ items = [], onChange }) {
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }));
  const [over, setOver] = useState(false);

  const handleFiles = useCallback(
    async (files) => {
      const fileArr = Array.from(files).filter((f) => f.type.startsWith('image/'));
      if (!fileArr.length) return;

      // Add placeholders immediately
      const placeholders = fileArr.map((f) => ({
        id: `upload_${Date.now()}_${Math.random()}`,
        url: null,
        alt: f.name.replace(/\.[^.]+$/, ''),
        layout: 'full',
        aspect: 1,
        uploading: true,
        progress: 0,
      }));

      let currentItems = [...items, ...placeholders];
      onChange(currentItems);

      for (const [i, file] of fileArr.entries()) {
        const ph = placeholders[i];
        try {
          const result = await adminApi.upload(file, (progress) => {
            onChange((prev) =>
              prev.map((item) => item.id === ph.id ? { ...item, progress } : item)
            );
          });
          onChange((prev) =>
            prev.map((item) =>
              item.id === ph.id
                ? {
                    ...item,
                    url: result.url,
                    urlLarge: result.urlLarge,
                    width: result.width,
                    height: result.height,
                    aspect: result.aspect,
                    uploading: false,
                    progress: 100,
                  }
                : item
            )
          );
        } catch (err) {
          toast.error(`Failed to upload ${file.name}`);
          onChange((prev) => prev.filter((item) => item.id !== ph.id));
        }
      }
    },
    [items, onChange]
  );

  function handleDragEnd(event) {
    const { active, over: dndOver } = event;
    if (!dndOver || active.id === dndOver.id) return;
    const oldIdx = items.findIndex((x) => x.id === active.id);
    const newIdx = items.findIndex((x) => x.id === dndOver.id);
    onChange(arrayMove(items, oldIdx, newIdx));
  }

  function handleItemChange(id, patch) {
    onChange(items.map((item) => (item.id === id ? { ...item, ...patch } : item)));
  }

  function handleDelete(id) {
    onChange(items.filter((item) => item.id !== id));
  }

  return (
    <div>
      <div
        className={`dropzone${over ? ' over' : ''}`}
        onClick={() => document.getElementById('gallery-file-input')?.click()}
        onDragOver={(e) => { e.preventDefault(); setOver(true); }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => {
          e.preventDefault(); setOver(false);
          handleFiles(e.dataTransfer.files);
        }}
      >
        Drop images here or click to select (jpg, png, webp)
      </div>
      <input
        id="gallery-file-input"
        type="file"
        accept="image/*"
        multiple
        style={{ display: 'none' }}
        onChange={(e) => handleFiles(e.target.files)}
      />
      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
        <SortableContext items={items.map((x) => x.id)} strategy={rectSortingStrategy}>
          <div className="gallery-grid">
            {items.map((item) => (
              <SortableGalleryItem
                key={item.id}
                item={item}
                onChange={handleItemChange}
                onDelete={handleDelete}
              />
            ))}
          </div>
        </SortableContext>
      </DndContext>
    </div>
  );
}

