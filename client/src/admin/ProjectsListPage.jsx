import React, { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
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
  verticalListSortingStrategy,
  arrayMove,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { adminApi } from './api.js';
import { toast, Confirm } from './components.jsx';
import { SERVER_ORIGIN, imageUrl } from '../config/api.js';

function SortableProjectCard({ project, onEdit, onDelete }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: project._id,
  });
  const style = { transform: CSS.Transform.toString(transform), transition };
  const [confirmDelete, setConfirmDelete] = useState(false);

  const thumb = project.coverImage?.url ? imageUrl(project.coverImage.url) : null;

  const titleEn =
    (typeof project.title === 'object'
      ? (project.title?.en || project.title?.it)
      : project.title) || '(Untitled)';

  return (
    <>
      <div
        ref={setNodeRef}
        style={style}
        className={`proj-card${isDragging ? ' dragging' : ''}`}
      >
        <span className="proj-card-drag" {...attributes} {...listeners}>⠿</span>
        {thumb ? (
          <img className="proj-card-thumb" src={thumb} alt={titleEn} />
        ) : (
          <div className="proj-card-thumb" />
        )}
        <div className="proj-card-info">
          <div className="proj-card-title">{titleEn}</div>
          <div className="proj-card-meta">
            {project.year} · {(project.category || []).join(', ')}
          </div>
        </div>
        <div className="proj-card-actions">
          {project.featured && <span className="badge badge-featured">★ Featured</span>}
          <span className={`badge badge-${project.status || 'draft'}`}>
            {project.status || 'draft'}
          </span>
          <a
            href={`/en/projects/${project.slug}`}
            target="_blank"
            rel="noreferrer"
            className="btn btn-ghost btn-sm"
          >
            ↗
          </a>
          <button className="btn btn-ghost btn-sm" onClick={() => onEdit(project._id)}>Edit</button>
          <button className="btn btn-danger btn-sm" onClick={() => setConfirmDelete(true)}>Delete</button>
        </div>
      </div>
      {confirmDelete && (
        <Confirm
          title="Delete project?"
          message={`"${titleEn}" will be permanently removed.`}
          onConfirm={() => { setConfirmDelete(false); onDelete(project._id); }}
          onCancel={() => setConfirmDelete(false)}
        />
      )}
    </>
  );
}

export default function ProjectsListPage() {
  const navigate = useNavigate();
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }));

  const load = useCallback(async () => {
    try {
      const data = await adminApi.getProjects();
      setProjects(Array.isArray(data) ? data : data.projects || []);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  async function handleDragEnd(event) {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const oldIdx = projects.findIndex((p) => p._id === active.id);
    const newIdx = projects.findIndex((p) => p._id === over.id);
    const reordered = arrayMove(projects, oldIdx, newIdx);
    setProjects(reordered);
    try {
      await adminApi.reorder(reordered.map((p) => p._id));
      toast.success('Order saved');
    } catch (err) {
      toast.error(err.message);
      load();
    }
  }

  async function handleDelete(id) {
    try {
      await adminApi.deleteProject(id);
      setProjects((p) => p.filter((x) => x._id !== id));
      toast.success('Project deleted');
    } catch (err) {
      toast.error(err.message);
    }
  }

  return (
    <>
      <div className="adm-topbar">
        <span className="adm-topbar-title">Projects</span>
        <button className="btn btn-primary" onClick={() => navigate('/admin/projects/new')}>
          + New project
        </button>
      </div>
      <div className="adm-content">
        {loading ? (
          <div className="spinner" />
        ) : (
          <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
            <SortableContext items={projects.map((p) => p._id)} strategy={verticalListSortingStrategy}>
              {projects.map((p) => (
                <SortableProjectCard
                  key={p._id}
                  project={p}
                  onEdit={(id) => navigate(`/admin/projects/${id}`)}
                  onDelete={handleDelete}
                />
              ))}
            </SortableContext>
          </DndContext>
        )}
        {!loading && projects.length === 0 && (
          <p style={{ color: 'var(--muted)', textAlign: 'center', marginTop: '40px' }}>
            No projects yet. Create your first one.
          </p>
        )}
      </div>
    </>
  );
}

