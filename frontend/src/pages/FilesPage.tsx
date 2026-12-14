import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Download, Trash2, Upload } from 'lucide-react';
import { filesApi } from '../api/endpoints';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { Badge, EmptyState, Spinner } from '../components/UI';
import type { FileAttachment, FileResourceType } from '../types/api';

export function FilesPage() {
  const { user } = useAuth();
  const { notify } = useToast();

  const [files, setFiles] = useState<FileAttachment[]>([]);
  const [loading, setLoading] = useState(true);
  const [resourceType, setResourceType] = useState<FileResourceType>('PROFILE');
  const [resourceId, setResourceId] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);

  const loadFiles = useCallback(async () => {
    setLoading(true);
    try {
      const list = await filesApi.listMine();
      setFiles(list);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to load files', 'error');
    } finally {
      setLoading(false);
    }
  }, [notify]);

  useEffect(() => {
    loadFiles();
  }, [loadFiles]);

  useEffect(() => {
    if (resourceType === 'PROFILE' && user?.id) {
      setResourceId(user.id);
    }
  }, [resourceType, user]);

  const handleUpload = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedFile || !resourceId) return;
    setUploading(true);
    try {
      await filesApi.upload(resourceType, resourceId, selectedFile);
      notify('File uploaded securely!');
      setSelectedFile(null);
      loadFiles();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Upload failed', 'error');
    } finally {
      setUploading(false);
    }
  };

  const handleDownload = async (fileId: string) => {
    try {
      const res = await filesApi.getDownloadUrl(fileId);
      window.open(res.download_url, '_blank', 'noopener,noreferrer');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to generate download link', 'error');
    }
  };

  const handleDelete = async (fileId: string) => {
    try {
      await filesApi.delete(fileId);
      notify('File deleted');
      loadFiles();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Delete failed', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Private Files</h1>
        <p className="text-sm text-slate-500 mt-0.5">
          Upload documents (PDF, DOCX, images up to 10 MB) and generate temporary signed links.
        </p>
      </div>

      <form
        onSubmit={handleUpload}
        className="rounded-2xl bg-white border border-slate-200 p-6 grid grid-cols-1 md:grid-cols-4 gap-4 items-end"
      >
        <div>
          <label className="block text-xs font-medium text-slate-600 mb-1">Resource Type</label>
          <select
            value={resourceType}
            onChange={(e) => setResourceType(e.target.value as FileResourceType)}
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
          >
            <option value="PROFILE">PROFILE</option>
            <option value="JOB">JOB</option>
            <option value="PROPOSAL">PROPOSAL</option>
            <option value="CONTRACT">CONTRACT</option>
            <option value="MILESTONE">MILESTONE</option>
          </select>
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-600 mb-1">Resource UUID</label>
          <input
            required
            value={resourceId}
            onChange={(e) => setResourceId(e.target.value)}
            placeholder="UUID"
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-600 mb-1">File</label>
          <input
            type="file"
            required
            onChange={(e) => setSelectedFile(e.target.files?.[0] || null)}
            className="w-full text-sm text-slate-600 file:mr-2 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:bg-[var(--accent-forest-soft)] file:text-[var(--accent-forest)] file:font-medium"
          />
        </div>
        <button
          type="submit"
          disabled={uploading || !selectedFile}
          className="flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-[var(--accent-forest)] text-white text-sm font-medium hover:bg-[var(--accent-forest-hover)] disabled:opacity-50"
        >
          <Upload className="w-4 h-4" />
          {uploading ? 'Uploading...' : 'Upload'}
        </button>
      </form>

      {loading ? (
        <Spinner label="Loading files..." />
      ) : files.length === 0 ? (
        <EmptyState
          title="No files uploaded"
          description="Upload a resume, portfolio, or project attachment above."
        />
      ) : (
        <div className="rounded-2xl bg-white border border-slate-200 divide-y divide-slate-100">
          {files.map((f) => (
            <div key={f.id} className="p-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <p className="text-sm font-medium text-slate-900">{f.original_filename}</p>
                  <Badge>{f.resource_type}</Badge>
                </div>
                <p className="text-xs text-slate-500 mt-0.5">
                  {(f.size / 1024).toFixed(1)} KB · {f.mime_type} ·{' '}
                  {new Date(f.created_at).toLocaleDateString()}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => handleDownload(f.id)}
                  className="flex items-center gap-1 px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  <Download className="w-3.5 h-3.5" />
                  Download
                </button>
                <button
                  onClick={() => handleDelete(f.id)}
                  className="flex items-center gap-1 px-3 py-1.5 rounded-xl border border-rose-200 text-xs font-medium text-rose-600 hover:bg-rose-50"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
