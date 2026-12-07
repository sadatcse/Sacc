'use client';
import { useMemo, useState } from 'react';
import Link from 'next/link';
import { FaPlus, FaExternalLinkAlt, FaUserGraduate, FaTags, FaTrash, FaArrowUp, FaArrowDown } from 'react-icons/fa';
import useApi from '@/hooks/useApi';
import { SOCIAL_LINKS } from '@/config/socialLinks';
import { apiSecure, apiError } from '@/lib/api-client';
import { BUILTIN_COMMITTEE_TYPES, DEFAULT_COMMITTEE_TYPES, MAX_COMMITTEE_TYPES, committeeTypeOf } from '@/config/committee';
import PageTitle from '@/components/dashboard/PageTitle';
import DataTable from '@/components/dashboard/DataTable';
import CrudModal from '@/components/dashboard/CrudModal';
import Card from '@/components/ui/Card';
import Badge from '@/components/ui/Badge';
import Button from '@/components/ui/Button';
import Alert from '@/components/ui/Alert';
import Modal from '@/components/ui/Modal';
import ConfirmDialog from '@/components/ui/ConfirmDialog';
import { Input } from '@/components/forms/FormField';
import { formatStudentId } from '@/lib/student-id';

const KIND_OPTIONS = [{ value: 'student', label: 'Student' }, { value: 'faculty', label: 'Faculty' }];
const SHIFT_OPTIONS = [{ value: '', label: 'Choose…' }, { value: 'day', label: 'Day' }, { value: 'evening', label: 'Evening' }];
const SHIFT_LABELS = { day: 'Day', evening: 'Evening' };

// Dashboard → Executives → Convert to Alumni (graduated student executives)
const ALUMNI_FIELDS = [
  { name: 'graduationYear', label: 'Graduation year', type: 'number', placeholder: String(new Date().getFullYear()) },
  { name: 'jobTitle', label: 'Current job title', placeholder: 'Software Engineer' },
  { name: 'company', label: 'Company / University', full: true },
  { name: 'hideProfile', label: 'Don’t show this profile on the website (keep it private)', type: 'checkbox', full: true },
];

// Students need ID, batch, department and shift; faculty need department and designation
const personFields = (values) => [
  { name: 'kind', label: 'Type', type: 'select', options: KIND_OPTIONS, required: true },
  { name: 'name', label: 'Full name', required: true },
  ...(values.kind === 'faculty'
    ? [
        { name: 'designation', label: 'Designation', required: true, placeholder: 'Assistant Professor' },
        { name: 'department', label: 'Department', required: true, placeholder: 'Computer Science & Engineering' },
        { name: 'employeeId', label: 'Employee ID', placeholder: '0012501' },
        { name: 'school', label: 'School', placeholder: 'School of Engineering' },
        { name: 'office', label: 'Office', placeholder: 'Office of the IT' },
        { name: 'officePhone', label: 'Office phone', placeholder: '09614008008 Ext. 1015', help: 'Shown on the public profile.' },
      ]
    : [
        { name: 'studentId', label: 'Student ID', required: true, placeholder: '221000101' },
        { name: 'batch', label: 'Batch', required: true, placeholder: 'CSE 22' },
        { name: 'department', label: 'Department', required: true, placeholder: 'Computer Science & Engineering' },
        { name: 'shift', label: 'Shift', type: 'select', options: SHIFT_OPTIONS, required: true },
      ]),
  { type: 'heading', label: 'Private contact (admins only)' },
  { name: 'phone', label: 'Cell phone', type: 'tel', placeholder: '01XXXXXXXXX', help: 'Never shown on the website.' },
  { name: 'personalEmail', label: 'Personal email', type: 'email', help: 'Never shown on the website.' },
  { type: 'heading', label: 'Profile' },
  { name: 'slug', label: 'URL slug', placeholder: 'auto from name', help: 'Profile URL: /executives/<slug>' },
  { name: 'photo', label: 'Photo', type: 'image', folder: 'executives', help: 'Square photos look best (e.g. 600 × 600).' },
  { name: 'bio', label: 'Bio', type: 'textarea', rows: 3 },
  { type: 'heading', label: 'Links (public)' },
  ...SOCIAL_LINKS.map((l) => ({
    name: `links.${l.key}`,
    label: l.key === 'email' ? 'Official email (public)' : l.label,
    type: l.key === 'email' ? 'email' : 'url',
  })),
];

const positionFields = (people, types) => [
  { name: 'executive', label: 'Person', type: 'select', required: true, options: [{ value: '', label: 'Choose…' }, ...people.map((p) => ({ value: p._id, label: p.name }))] },
  { name: 'role', label: 'Role', required: true, placeholder: 'President' },
  { name: 'year', label: 'Year', type: 'number', required: true },
  { name: 'type', label: 'Type', type: 'select', options: types.map((t) => ({ value: t.value, label: t.label })), help: 'Need another type? Use “Manage types”.' },
  { name: 'order', label: 'Display order', type: 'number', help: 'Lower numbers show first (President = 0).' },
];

const TYPE_COLORS = { advisor: 'amber', executive: 'blue' };

// Committee types: add, rename, reorder, remove. Each type is its own group on /executives (in this order).
function TypesModal({ types, onSaved, onClose }) {
  const [rows, setRows] = useState(() => types.map((t) => ({ ...t })));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const update = (i, patch) => setRows((r) => r.map((row, j) => (j === i ? { ...row, ...patch } : row)));
  const move = (i, d) => setRows((r) => {
    const next = [...r];
    [next[i], next[i + d]] = [next[i + d], next[i]];
    return next;
  });

  const save = async () => {
    setBusy(true);
    setError('');
    try {
      const res = await apiSecure.put('/settings/committee', { types: rows });
      await onSaved(res.data.data.types);
    } catch (err) {
      setError(apiError(err));
      setBusy(false);
    }
  };

  return (
    <Modal
      open
      size="lg"
      title="Committee types"
      onClose={busy ? undefined : onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={busy}>Cancel</Button>
          <Button onClick={save} disabled={busy || rows.some((r) => !r.label.trim())}>{busy ? 'Saving…' : 'Save types'}</Button>
        </>
      }
    >
      <p className="mb-4 text-sm text-muted">
        Each type is a separate group on the Executives page, shown in this order. “Faculty Advisor” and “Student Executive” can be renamed but not removed — advisors sign the certificates, student executives receive them.
      </p>
      <ul className="space-y-3">
        {rows.map((row, i) => {
          const builtin = BUILTIN_COMMITTEE_TYPES.includes(row.value);
          return (
            <li key={row.value || `new-${i}`} className="rounded-lg border border-line/10 bg-canvas-2 p-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <Input label="Name (one person)" name={`type-label-${i}`} required value={row.label} onChange={(e) => update(i, { label: e.target.value })} disabled={busy} placeholder="e.g. Advisory Council Member" />
                <Input label="Group title on the website" name={`type-heading-${i}`} value={row.heading || ''} onChange={(e) => update(i, { heading: e.target.value })} disabled={busy} placeholder="e.g. Advisory Council" />
              </div>
              <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-subtle">
                {builtin ? (
                  <span>Built-in · {row.value === 'advisor' ? 'signs certificates' : 'gets a certificate'}</span>
                ) : (
                  <label className="flex items-center gap-2">
                    <input type="checkbox" checked={Boolean(row.certificate)} onChange={(e) => update(i, { certificate: e.target.checked })} disabled={busy} />
                    Gets a student executive certificate
                  </label>
                )}
                <div className="flex gap-1">
                  <Button size="sm" variant="ghost" disabled={busy || i === 0} onClick={() => move(i, -1)} aria-label="Move up"><FaArrowUp /></Button>
                  <Button size="sm" variant="ghost" disabled={busy || i === rows.length - 1} onClick={() => move(i, 1)} aria-label="Move down"><FaArrowDown /></Button>
                  {!builtin && <Button size="sm" variant="ghost" disabled={busy} onClick={() => setRows((r) => r.filter((_, j) => j !== i))}><FaTrash /> Remove</Button>}
                </div>
              </div>
            </li>
          );
        })}
      </ul>
      <Alert type="error" className="mt-3">{error}</Alert>
      <Button variant="secondary" size="sm" className="mt-3" disabled={busy || rows.length >= MAX_COMMITTEE_TYPES} onClick={() => setRows((r) => [...r, { value: '', label: '', heading: '', certificate: false }])}>
        <FaPlus /> Add type
      </Button>
    </Modal>
  );
}

// Highlights required details that haven't been filled in yet
function Missing() {
  return <span className="text-xs font-medium text-red-500">missing</span>;
}

export default function ExecutivesManager() {
  const people = useApi('/executives?all=1', { initialData: [], select: (res) => res.data || [] });
  const positions = useApi('/committee', { initialData: [], select: (res) => res.data || [] });
  const committeeSetting = useApi('/settings/committee', { select: (res) => res.data });
  const types = committeeSetting.data?.types || DEFAULT_COMMITTEE_TYPES;
  const [editingTypes, setEditingTypes] = useState(false);
  const years = useMemo(() => [...new Set(positions.data.map((p) => p.year))].sort((a, b) => b - a), [positions.data]);
  const [chosenYear, setYear] = useState(null);
  const year = chosenYear ?? years[0] ?? new Date().getFullYear();
  const [editingPerson, setEditingPerson] = useState(null);
  const [editingPosition, setEditingPosition] = useState(null);
  const [converting, setConverting] = useState(null);
  const [reverting, setReverting] = useState(null); // person whose Convert to Alumni is being undone
  const [revertBusy, setRevertBusy] = useState(false);
  const [revertError, setRevertError] = useState('');
  const [notice, setNotice] = useState('');

  // Creates (or links) the person's alumni entry from their executive details; the photo, links and
  // latest club position come along. A linked student login becomes an alumni account too.
  const convertToAlumni = async (values) => {
    const res = await apiSecure.post(`/executives/${converting._id}/alumni`, { ...values, graduationYear: Number(values.graduationYear) || undefined });
    setNotice(`${converting.name}: ${res.data.message}`);
    setConverting(null);
    await people.reload();
  };

  const revertAlumni = async () => {
    setRevertBusy(true);
    setRevertError('');
    try {
      const res = await apiSecure.delete(`/executives/${reverting._id}/alumni`);
      setNotice(res.data.message);
      setReverting(null);
      await people.reload();
    } catch (err) {
      setRevertError(apiError(err));
      setReverting(null);
    } finally {
      setRevertBusy(false);
    }
  };

  const committee = positions.data.filter((p) => p.year === year).sort((a, b) => a.order - b.order);

  const savePerson = async (values) => {
    const res = editingPerson._id
      ? await apiSecure.patch(`/executives/${editingPerson._id}`, values)
      : await apiSecure.post('/executives', values);
    setEditingPerson(null);
    await Promise.all([people.reload(), positions.reload()]);
    return res;
  };

  const removePerson = async () => {
    await apiSecure.delete(`/executives/${editingPerson._id}`);
    setEditingPerson(null);
    await Promise.all([people.reload(), positions.reload()]);
  };

  const savePosition = async (values) => {
    const body = { ...values, year: Number(values.year), order: Number(values.order) || 0 };
    if (editingPosition._id) await apiSecure.patch(`/committee/${editingPosition._id}`, body);
    else await apiSecure.post('/committee', body);
    setEditingPosition(null);
    setYear(body.year);
    await Promise.all([positions.reload(), people.reload()]);
  };

  const removePosition = async () => {
    await apiSecure.delete(`/committee/${editingPosition._id}`);
    setEditingPosition(null);
    await Promise.all([positions.reload(), people.reload()]);
  };

  const positionColumns = [
    { key: 'order', header: '#', className: 'w-12 text-faint' },
    { key: 'person', header: 'Person', render: (p) => <span className="font-medium text-ink">{p.executive?.name || '—'}</span> },
    { key: 'role', header: 'Role' },
    { key: 'type', header: 'Type', render: (p) => <Badge color={TYPE_COLORS[p.type] || 'green'}>{committeeTypeOf(types, p.type).label}</Badge> },
  ];

  const peopleColumns = [
    {
      key: 'name',
      header: 'Name',
      render: (p) => (
        <div>
          <p className="font-medium text-ink">{p.name}</p>
          <p className="text-xs text-subtle">/executives/{p.slug}</p>
        </div>
      ),
    },
    { key: 'kind', header: 'Type', render: (p) => <Badge color={p.kind === 'faculty' ? 'amber' : 'blue'}>{p.kind === 'faculty' ? 'Faculty' : 'Student'}</Badge> },
    { key: 'studentId', header: 'ID / Designation', render: (p) => (p.kind === 'faculty' ? p.designation : formatStudentId(p.studentId)) || <Missing /> },
    { key: 'batch', header: 'Batch', render: (p) => (p.kind === 'faculty' ? '—' : p.batch || <Missing />) },
    { key: 'department', header: 'Department', render: (p) => p.department || <Missing /> },
    { key: 'shift', header: 'Shift', render: (p) => (p.kind === 'faculty' ? '—' : SHIFT_LABELS[p.shift] || <Missing />) },
    { key: 'years', header: 'Years served', render: (p) => (p.years?.length ? p.years.join(', ') : <span className="text-faint">none</span>) },
    {
      key: 'alumni',
      header: 'Alumni',
      render: (p) =>
        p.kind === 'faculty' ? (
          '—'
        ) : p.alumni ? (
          <span className="flex flex-col items-start gap-1">
            <Link href="/dashboard/alumni" onClick={(e) => e.stopPropagation()} className="inline-flex items-center gap-1 text-xs font-medium text-green-600 hover:underline dark:text-green-400">
              <FaUserGraduate aria-hidden /> Alumni ✓
            </Link>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setReverting(p);
              }}
              className="text-xs font-medium text-red-600 hover:underline dark:text-red-400"
              title="Converted by mistake? Make them a student again"
            >
              Revert
            </button>
          </span>
        ) : (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setConverting(p);
            }}
            className="whitespace-nowrap text-xs font-medium text-primary-600 hover:underline dark:text-primary-400"
          >
            Convert to Alumni
          </button>
        ),
    },
  ];

  return (
    <>
      <PageTitle
        title="Executives"
        description="Committee members per year, and the people who served."
        actions={
          <>
            <Button variant="secondary" onClick={() => setEditingTypes(true)} disabled={!committeeSetting.data}><FaTags /> Manage types</Button>
            <Button variant="secondary" onClick={() => setEditingPerson({ kind: 'student', shift: '' })}><FaPlus /> Add person</Button>
            <Button onClick={() => setEditingPosition({ year, type: 'executive', order: committee.length })} disabled={!people.data.length}>
              <FaPlus /> Add to committee
            </Button>
          </>
        }
      />

      <Alert type="error" className="mb-4">{people.error || positions.error || committeeSetting.error}</Alert>

      <Card
        className="mb-6 p-0"
        title={
          <span className="flex flex-wrap items-center gap-3 px-5 pt-5">
            Committee
            <select
              value={year}
              onChange={(e) => setYear(Number(e.target.value))}
              className="rounded-lg border border-line/20 px-2 py-1 text-sm font-normal"
              aria-label="Committee year"
            >
              {[...new Set([...years, year])].sort((a, b) => b - a).map((y) => <option key={y} value={y}>{y}</option>)}
            </select>
            <Link href={`/executives?year=${year}`} target="_blank" className="flex items-center gap-1 text-xs font-normal text-primary-600 dark:text-primary-400 hover:underline">
              View page <FaExternalLinkAlt className="text-[10px]" />
            </Link>
          </span>
        }
      >
        <DataTable
          columns={positionColumns}
          rows={committee}
          loading={positions.loading}
          onRowClick={(p) => setEditingPosition({ ...p, executive: p.executive?._id })}
          emptyTitle={`No committee for ${year} yet`}
          emptyDescription="Use “Add to committee” to assign people to roles."
        />
      </Card>

      <Alert type="success" className="mb-4">{notice}</Alert>
      <Alert type="error" className="mb-4">{revertError}</Alert>
      <Card className="p-0" title={<span className="block px-5 pt-5">People ({people.data.length})</span>}>
        <DataTable columns={peopleColumns} rows={people.data} loading={people.loading} onRowClick={(p) => setEditingPerson(p)} emptyTitle="No people yet" />
      </Card>

      {editingPerson && (
        <CrudModal
          key={editingPerson._id || 'new-person'}
          open
          title={editingPerson._id ? `Edit ${editingPerson.name}` : 'Add person'}
          fields={personFields}
          initial={{ kind: 'student', ...editingPerson }}
          onSubmit={savePerson}
          onDelete={editingPerson._id ? removePerson : undefined}
          deleteLabel="Delete person"
          deleteMessage="This also removes every committee position they held."
          onClose={() => setEditingPerson(null)}
        />
      )}

      {converting && (
        <CrudModal
          key={`alumni-${converting._id}`}
          open
          title={`Convert ${converting.name} to Alumni`}
          fields={ALUMNI_FIELDS}
          initial={{ graduationYear: '', jobTitle: '', company: '', hideProfile: false }}
          submitLabel="Create alumni entry"
          onSubmit={convertToAlumni}
          onClose={() => setConverting(null)}
        />
      )}

      <ConfirmDialog
        open={Boolean(reverting)}
        title={`Revert ${reverting?.name || ''} to student?`}
        message="Their alumni entry is deleted (profile, Alumni ID, directory listing). If their login was switched to alumni, it becomes a student login again. Their executive details and committee history stay."
        confirmLabel="Revert"
        loading={revertBusy}
        onConfirm={revertAlumni}
        onCancel={() => setReverting(null)}
      />

      {editingTypes && (
        <TypesModal
          types={types}
          onClose={() => setEditingTypes(false)}
          onSaved={async (saved) => {
            committeeSetting.setData({ types: saved });
            setEditingTypes(false);
            setNotice('Committee types saved.');
          }}
        />
      )}

      {editingPosition && (
        <CrudModal
          key={editingPosition._id || 'new-position'}
          open
          title={editingPosition._id ? 'Edit committee position' : `Add to ${year} committee`}
          fields={positionFields(people.data, types)}
          initial={editingPosition}
          onSubmit={savePosition}
          onDelete={editingPosition._id ? removePosition : undefined}
          deleteLabel="Remove from committee"
          onClose={() => setEditingPosition(null)}
        />
      )}
    </>
  );
}
