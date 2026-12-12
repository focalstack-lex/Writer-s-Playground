// =============================================
// storage.ts - Tauri-ready storage and file export adapter
// =============================================
// All browser file downloads, clipboard copies, and print triggers route
// through this adapter so a future Tauri desktop shell can swap native
// dialogs and filesystem writes without touching UI components.

export interface FileExportRequest {
  filename: string;
  mimeType: string;
  content: string;
}

export interface StorageAdapter {
  readonly runtime: "web" | "tauri";
  downloadFile(request: FileExportRequest): Promise<void>;
  printDocument(): void;
  copyText(text: string): Promise<boolean>;
}

export const webStorageAdapter: StorageAdapter = {
  runtime: "web",

  async downloadFile({ filename, mimeType, content }: FileExportRequest): Promise<void> {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    try {
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = filename;
      anchor.rel = "noopener";
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
    } finally {
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    }
  },

  printDocument(): void {
    window.print();
  },

  async copyText(text: string): Promise<boolean> {
    if (!navigator.clipboard?.writeText) {
      return false;
    }
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch (error) {
      console.warn("Clipboard write failed:", error);
      return false;
    }
  },
};

let activeAdapter: StorageAdapter = webStorageAdapter;

export function getStorageAdapter(): StorageAdapter {
  return activeAdapter;
}

export function setStorageAdapter(adapter: StorageAdapter): void {
  activeAdapter = adapter;
}
