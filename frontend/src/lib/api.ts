export const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api';
export const BACKEND_URL = process.env.NEXT_PUBLIC_BACKEND_URL || 'http://localhost:5000';
export const UPLOADS_URL = process.env.NEXT_PUBLIC_UPLOADS_URL || 'http://localhost:5000/uploads';

export interface UserSession {
  id: number;
  username: string;
  nama_lengkap: string;
  email: string | null;
  role: 'admin' | 'pembimbing' | 'siswa';
  foto: string | null;
  siswa_id?: number | null;
  siswa?: {
    id: number;
    nisn: string;
    kelas: string;
    jurusan: string;
    alamat_kost: string | null;
    penempatan_id: number | null;
  };
}

export function getFotoUrl(foto: string | null | undefined, folder = 'profil'): string | null {
  if (!foto) return null;
  if (foto.startsWith('http://') || foto.startsWith('https://')) return foto;
  if (foto.includes('/')) return `${UPLOADS_URL}/${foto}`;
  return `${UPLOADS_URL}/${folder}/${foto}`;
}

export async function apiFetch<T = any>(
  endpoint: string,
  options: RequestInit = {}
): Promise<T> {
  const isFormData = typeof FormData !== 'undefined' && options.body instanceof FormData;
  const headers: Record<string, string> = {
    ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
    ...((options.headers as Record<string, string>) || {}),
  };

  const res = await fetch(`${API_URL}${endpoint}`, {
    ...options,
    headers,
    credentials: 'include',
    cache: 'no-store',
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err: any = new Error(data.message || `Request failed (${res.status})`);
    err.status = res.status;
    err.data = data;
    throw err;
  }
  return data as T;
}

export function formatTanggalID(dateStr: string | null | undefined): string {
  if (!dateStr) return '-';
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return String(dateStr);
  return d.toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

export function formatJam(timeStr: string | null | undefined): string {
  if (!timeStr) return '-';
  return String(timeStr).slice(0, 5);
}
