'use client';
import { useEffect, useState } from 'react';
import { FaArrowDown, FaArrowUp, FaExternalLinkAlt, FaPlus, FaTimes, FaTrash, FaUserPlus } from 'react-icons/fa';
import { api, apiSecure, apiError } from '@/lib/api-client';
import EntityForm, { setPath } from '@/components/forms/EntityForm';
import PageTitle from '@/components/dashboard/PageTitle';
import Card from '@/components/ui/Card';
import Button from '@/components/ui/Button';
import Alert from '@/components/ui/Alert';
import { FormSkeleton } from '@/components/loading/PageSkeletons';

const MAX_PROJECTS = 20;
const MAX_MEMBERS = 10;
const inputClass = 'h-10 w-full min-w-0 rounded-lg border border-line/15 bg-surface px-3 text-sm text-ink outline-none placeholder:text-faint focus:border-orange-500 disabled:opacity-50';

// 2410043006 → 241-0043-006 while typing (other text is left alone)
const formatId = (value) => {
  if (!/^[\d\s-]*$/.test(value)) return value;
  const d = value.replace(/\D/g, '').slice(0, 10);
  return [d.slice(0, 3), d.slice(3, 7), d.slice(7)].filter(Boolean).join('-');
};

// "Project completed by" — one row per person: name + student ID
function MembersEditor({ members = [], onChange, disabled }) {
  const update = (i, key, value) => onChange(members.map((m, j) => (j === i ? { ...m, [key]: value } : m)));
  return (
    <div className="mt-4">
      <p className="mb-2 text-sm font-medium text-ink-2">Project completed by <span className="text-xs font-normal text-subtle">(shown in the popup)</span></p>
      <div className="space-y-2">
        {members.map((m, i) => (
          <div key={i} className="flex flex-col gap-2 rounded-lg border border-line/10 p-2 sm:flex-row sm:items-center sm:border-0 sm:p-0">
            <input value={m.name || ''} onChange={(e) => update(i, 'name', e.target.value)} placeholder="Full name" maxLength={100} disabled={disabled} className={inputClass} aria-label={`Person ${i + 1} name`} />
            <div className="flex gap-2 sm:w-56 sm:shrink-0">
              <input value={m.studentId || ''} onChange={(e) => update(i, 'studentId', formatId(e.target.value))} placeholder="ID e.g. 241-0043-006" inputMode="numeric" maxLength={20} disabled={disabled} className={`${inputClass} font-mono`} aria-label={`Person ${i + 1} student ID`} />
              <button type="button" onClick={() => onChange(members.filter((_, j) => j !== i))} disabled={disabled} className={`${iconButton} hover:text-red-600`} aria-label="Remove person" title="Remove person"><FaTimes /></button>
            </div>
          </div>
        ))}
      </div>
      <Button type="button" variant="secondary" className="mt-2" onClick={() => onChange([...members, { name: '', studentId: '' }])} disabled={disabled || members.length >= MAX_MEMBERS}>
        <FaUserPlus /> Add person
      </Button>
    </div>
  );
}

const SECTION_FIELDS = [
  { name: 'title', label: 'Section heading', placeholder: 'Project Showcase' },
  { name: 'show', label: 'Show this section on the home page', type: 'checkbox' },
];

const PROJECT_FIELDS = [
  { name: 'title', label: 'Project title', required: true, placeholder: 'Smart Home Automation' },
  { name: 'link', label: 'Link (optional) — shown as a “View project” button in the popup', placeholder: '/news/project-demo-2026 or https://github.com/…' },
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
        description="The project cards shown on the home page. Clicking a card opens a popup with the photo, title, who completed it and the link."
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
                <MembersEditor members={item.members} onChange={(list) => updateItem(index, 'members', list)} disabled={saving} />
              </div>
            ))}
            <Button type="button" variant="secondary" onClick={() => setItems([...items, { title: '', image: '', link: '', members: [] }])} disabled={saving || items.length >= MAX_PROJECTS}>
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
