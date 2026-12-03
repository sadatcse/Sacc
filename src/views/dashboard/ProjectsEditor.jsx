'use client';
import { useEffect, useState } from 'react';
import { FaArrowDown, FaArrowUp, FaExternalLinkAlt, FaPlus, FaTrash } from 'react-icons/fa';
import { api, apiSecure, apiError } from '@/lib/api-client';
import EntityForm, { setPath } from '@/components/forms/EntityForm';
import PageTitle from '@/components/dashboard/PageTitle';
import Card from '@/components/ui/Card';
import Button from '@/components/ui/Button';
import Alert from '@/components/ui/Alert';
import { FormSkeleton } from '@/components/loading/PageSkeletons';

const MAX_PROJECTS = 20;

const SECTION_FIELDS = [
  { name: 'title', label: 'Section heading', placeholder: 'Project Showcase' },
  { name: 'show', label: 'Show this section on the home page', type: 'checkbox' },
];

const PROJECT_FIELDS = [
  { name: 'title', label: 'Project title', required: true, placeholder: 'Smart Home Automation' },
  { name: 'link', label: 'Link (optional) — clicking the card opens it', placeholder: '/news/project-demo-2026 or https://github.com/…' },
  { name: 'image', label: 'Photo', type: 'image', folder: 'projects', aspect: 'wide', required: true, placeholder: 'Upload a photo or paste a https:// link', help: 'Landscape photos look best (4:3).' },
];

const iconButton = 'rounded p-2 text-faint hover:bg-line/10 hover:text-body disabled:opacity-30';

// Edits the home page "Project Showcase" cards (Setting 'projects')
export default function ProjectsEditor() {
  const [values, setValues] = useState(null);
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState({ type: '', message: '' });

  useEffect(() => {
    api
      .get('/settings/projects')
      .then((res) => setValues(res.data.data))
      .catch((err) => setStatus({ type: 'error', message: apiError(err, 'Could not load the projects.') }));
  }, []);

  if (!values) return status.message ? <Alert type="error">{status.message}</Alert> : <FormSkeleton cards={3} />;

  const items = values.items || [];
  const setItems = (next) => setValues((s) => ({ ...s, items: next }));
  const updateItem = (index, name, value) => setItems(items.map((item, i) => (i === index ? setPath(item, name, value) : item)));
  const move = (index, step) => {
    const next = [...items];
    [next[index], next[index + step]] = [next[index + step], next[index]];
    setItems(next);
  };

  const save = async (e) => {
    e.preventDefault();
    setSaving(true);
    setStatus({ type: '', message: '' });
    try {
      const res = await apiSecure.put('/settings/projects', values);
      setValues(res.data.data);
      setStatus({ type: 'success', message: 'Project Showcase saved — it is live on the home page now.' });
    } catch (err) {
      setStatus({ type: 'error', message: apiError(err, 'Could not save.') });
    } finally {
      setSaving(false);
    }
  };

  const saveButton = <Button type="submit" disabled={saving}>{saving ? 'Saving…' : 'Save changes'}</Button>;

  return (
    <form onSubmit={save}>
      <PageTitle
        title="Project Showcase"
        description="The project cards shown on the home page. Add, edit, reorder or remove projects."
        actions={
          <>
            <Button variant="secondary" href="/#about" target="_blank"><FaExternalLinkAlt /> View home page</Button>
            {saveButton}
          </>
        }
      />
      <Alert type={status.type || 'info'} className="mb-4">{status.message}</Alert>

      <div className="space-y-6">
        <Card title="Section">
          <EntityForm fields={SECTION_FIELDS} values={values} onChange={(n, v) => setValues((s) => setPath(s, n, v))} disabled={saving} />
        </Card>

        <Card title={`Projects (${items.length})`}>
          <div className="space-y-4">
            {items.length === 0 && <p className="text-sm text-subtle">No projects yet — the section is hidden on the home page until you add one.</p>}
            {items.map((item, index) => (
              <div key={index} className="rounded-lg border border-line/10 bg-canvas p-4">
                <div className="mb-3 flex items-center justify-between">
                  <span className="text-sm font-semibold text-ink-2">#{index + 1} {item.title}</span>
                  <div className="flex items-center gap-1">
                    <button type="button" onClick={() => move(index, -1)} disabled={saving || index === 0} className={iconButton} aria-label="Move up" title="Move up"><FaArrowUp /></button>
                    <button type="button" onClick={() => move(index, 1)} disabled={saving || index === items.length - 1} className={iconButton} aria-label="Move down" title="Move down"><FaArrowDown /></button>
                    <button type="button" onClick={() => setItems(items.filter((_, i) => i !== index))} disabled={saving} className={`${iconButton} hover:text-red-600`} aria-label="Remove project" title="Remove"><FaTrash /></button>
                  </div>
                </div>
                <EntityForm fields={PROJECT_FIELDS} values={item} onChange={(n, v) => updateItem(index, n, v)} disabled={saving} />
              </div>
            ))}
            <Button type="button" variant="secondary" onClick={() => setItems([...items, { title: '', image: '', link: '' }])} disabled={saving || items.length >= MAX_PROJECTS}>
              <FaPlus /> Add project
            </Button>
            <p className="text-xs text-subtle">Up to {MAX_PROJECTS} projects. The home page shows 5 per row on large screens.</p>
          </div>
        </Card>
      </div>

      <div className="mt-6 flex justify-end">{saveButton}</div>
    </form>
  );
}
