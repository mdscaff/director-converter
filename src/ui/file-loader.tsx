import { useCallback, useState } from 'preact/hooks';

interface FileLoaderProps {
  onFileLoaded: (buffer: ArrayBuffer, filename: string) => void;
}

export function FileLoader({ onFileLoaded }: FileLoaderProps) {
  const [dragging, setDragging] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleFile = useCallback(async (file: File) => {
    setLoading(true);
    try {
      const buffer = await file.arrayBuffer();
      onFileLoaded(buffer, file.name);
    } catch (e) {
      console.error('Failed to read file:', e);
    } finally {
      setLoading(false);
    }
  }, [onFileLoaded]);

  const onDrop = useCallback((e: DragEvent) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer?.files[0];
    if (file) handleFile(file);
  }, [handleFile]);

  const onDragOver = useCallback((e: DragEvent) => {
    e.preventDefault();
    setDragging(true);
  }, []);

  const onDragLeave = useCallback(() => {
    setDragging(false);
  }, []);

  const onChange = useCallback((e: Event) => {
    const input = e.target as HTMLInputElement;
    const file = input.files?.[0];
    if (file) handleFile(file);
  }, [handleFile]);

  return (
    <div
      class={`file-loader ${dragging ? 'dragging' : ''}`}
      onDrop={onDrop}
      onDragOver={onDragOver}
      onDragLeave={onDragLeave}
    >
      {loading ? (
        <div class="file-loader-loading">Parsing Director file...</div>
      ) : (
        <>
          <div class="file-loader-icon">
            <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
              <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
              <polyline points="14 2 14 8 20 8" />
              <line x1="12" y1="18" x2="12" y2="12" />
              <line x1="9" y1="15" x2="12" y2="12" />
              <line x1="15" y1="15" x2="12" y2="12" />
            </svg>
          </div>
          <div class="file-loader-text">
            Drop a <strong>.dir</strong> file here or{' '}
            <label class="file-loader-browse">
              browse
              <input
                type="file"
                accept=".dir,.dxr,.cst"
                onChange={onChange}
                style="display:none"
              />
            </label>
          </div>
          <div class="file-loader-hint">Macromedia Director 5-7 files supported</div>
        </>
      )}
    </div>
  );
}
