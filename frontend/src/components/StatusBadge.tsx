'use client';

const BADGE_CLASS: Record<string, string> = {
  hadir: 'badge badge-success',
  disetujui: 'badge badge-success',
  izin: 'badge badge-info',
  sakit: 'badge badge-warning',
  pending: 'badge badge-warning',
  revisi: 'badge badge-warning',
  alpha: 'badge badge-danger',
  ditolak: 'badge badge-danger',
  mutasi: 'badge badge-secondary',
};

const LABELS: Record<string, string> = {
  hadir: 'Hadir',
  izin: 'Izin',
  sakit: 'Sakit',
  alpha: 'Alpha',
  pending: 'Pending',
  disetujui: 'Disetujui',
  revisi: 'Revisi',
  ditolak: 'Ditolak',
  mutasi: 'Mutasi',
};

export function StatusBadge({ status }: { status: string }) {
  const key = (status || '').toLowerCase();
  return <span className={BADGE_CLASS[key] || 'badge badge-primary'}>{LABELS[key] || status}</span>;
}
