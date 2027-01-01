import { LocalUsbMediaItem } from '../types/launcher';

const DB_NAME = 'solis_tv_usb_media_v1';
const HANDLE_STORE = 'directory_handles';
const HANDLE_KEY = 'primary_usb_folder';

const IMAGE_EXTENSIONS = new Set(['.jpg', '.jpeg', '.png', '.webp', '.avif', '.bmp']);
const VIDEO_EXTENSIONS = new Set(['.mp4', '.webm', '.mov', '.m4v', '.mkv']);

interface DirectoryHandlePermissionDescriptor {
  mode?: 'read' | 'readwrite';
}

interface ExtendedDirectoryHandle extends FileSystemDirectoryHandle {
  queryPermission?: (descriptor?: DirectoryHandlePermissionDescriptor) => Promise<PermissionState>;
  requestPermission?: (descriptor?: DirectoryHandlePermissionDescriptor) => Promise<PermissionState>;
}

declare global {
  interface Window {
    showDirectoryPicker?: (options?: {
      id?: string;
      mode?: 'read' | 'readwrite';
    }) => Promise<FileSystemDirectoryHandle>;
    SolisTVBridge?: {
      launchApp?: (packageName: string) => boolean;
      listUsbMedia?: () => string;
      getInstalledApps?: () => string;
      getDeviceInfo?: () => string;
    };
  }
}

function getExtension(filename: string): string {
  const dot = filename.lastIndexOf('.');
  return dot >= 0 ? filename.slice(dot).toLowerCase() : '';
}

function openMediaDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(HANDLE_STORE)) {
        db.createObjectStore(HANDLE_STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function saveDirectoryHandle(handle: FileSystemDirectoryHandle): Promise<void> {
  const db = await openMediaDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(HANDLE_STORE, 'readwrite');
    tx.objectStore(HANDLE_STORE).put(handle, HANDLE_KEY);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function getSavedDirectoryHandle(): Promise<FileSystemDirectoryHandle | null> {
  try {
    const db = await openMediaDb();
    return new Promise((resolve) => {
      const tx = db.transaction(HANDLE_STORE, 'readonly');
      const req = tx.objectStore(HANDLE_STORE).get(HANDLE_KEY);
      req.onsuccess = () => resolve((req.result as FileSystemDirectoryHandle) || null);
      req.onerror = () => resolve(null);
    });
  } catch {
    return null;
  }
}

export async function clearSavedDirectoryHandle(): Promise<void> {
  try {
    const db = await openMediaDb();
    const tx = db.transaction(HANDLE_STORE, 'readwrite');
    tx.objectStore(HANDLE_STORE).delete(HANDLE_KEY);
  } catch {
    // ignore
  }
}

export function isDirectoryPickerSupported(): boolean {
  return typeof window !== 'undefined' && typeof window.showDirectoryPicker === 'function';
}

async function probeImageDimensions(url: string): Promise<{ width: number; height: number } | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve({ width: img.naturalWidth, height: img.naturalHeight });
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

async function scanDirectoryRecursive(
  dirHandle: ExtendedDirectoryHandle,
  prefix: string,
  items: LocalUsbMediaItem[],
  maxItems = 80
): Promise<void> {
  if (!dirHandle.entries || items.length >= maxItems) return;

  for await (const [name, handle] of dirHandle.entries()) {
    if (items.length >= maxItems) break;
    const relPath = prefix ? `${prefix}/${name}` : name;

    if (handle.kind === 'directory') {
      await scanDirectoryRecursive(handle as ExtendedDirectoryHandle, relPath, items, maxItems);
    } else if (handle.kind === 'file') {
      const ext = getExtension(name);
      const isImage = IMAGE_EXTENSIONS.has(ext);
      const isVideo = VIDEO_EXTENSIONS.has(ext);
      if (!isImage && !isVideo) continue;

      const file = await (handle as FileSystemFileHandle).getFile();
      const objectUrl = URL.createObjectURL(file);
      let dims: { width: number; height: number } | null = null;
      if (isImage) {
        dims = await probeImageDimensions(objectUrl);
      }

      items.push({
        id: `usb_${relPath}_${file.size}`,
        name,
        relativePath: relPath,
        mediaType: isVideo ? 'video' : 'image',
        objectUrl,
        sizeBytes: file.size,
        width: dims?.width,
        height: dims?.height,
        sourceKind: 'fs_handle',
      });
    }
  }
}

export async function pickAndScanUsbFolder(): Promise<{
  folderName: string;
  items: LocalUsbMediaItem[];
} | null> {
  if (!window.showDirectoryPicker) return null;
  const handle = (await window.showDirectoryPicker({
    id: 'solis_usb_media',
    mode: 'read',
  })) as ExtendedDirectoryHandle;
  await saveDirectoryHandle(handle);
  const items: LocalUsbMediaItem[] = [];
  await scanDirectoryRecursive(handle, '', items);
  return { folderName: handle.name, items };
}

export async function restoreSavedUsbFolder(requestAccessIfNeeded = false): Promise<{
  folderName: string;
  items: LocalUsbMediaItem[];
  needsPermissionPrompt: boolean;
} | null> {
  // Check native Android TV bridge first
  if (window.SolisTVBridge?.listUsbMedia) {
    try {
      const raw = window.SolisTVBridge.listUsbMedia();
      const parsed = JSON.parse(raw) as Array<{
        name: string;
        path: string;
        url: string;
        mediaType: 'image' | 'video';
        sizeBytes?: number;
      }>;
      return {
        folderName: 'USB Storage (Android TV)',
        needsPermissionPrompt: false,
        items: parsed.map((item, i) => ({
          id: `android_usb_${i}_${item.name}`,
          name: item.name,
          relativePath: item.path,
          mediaType: item.mediaType,
          objectUrl: item.url,
          sizeBytes: item.sizeBytes || 0,
          sourceKind: 'android_bridge',
        })),
      };
    } catch {
      // fall back to browser File System Access
    }
  }

  const handle = (await getSavedDirectoryHandle()) as ExtendedDirectoryHandle | null;
  if (!handle) return null;

  let perm: PermissionState = 'granted';
  if (handle.queryPermission) {
    perm = await handle.queryPermission({ mode: 'read' });
  }
  if (perm !== 'granted' && requestAccessIfNeeded && handle.requestPermission) {
    perm = await handle.requestPermission({ mode: 'read' });
  }
  if (perm !== 'granted') {
    return {
      folderName: handle.name,
      items: [],
      needsPermissionPrompt: true,
    };
  }

  const items: LocalUsbMediaItem[] = [];
  await scanDirectoryRecursive(handle, '', items);
  return {
    folderName: handle.name,
    items,
    needsPermissionPrompt: false,
  };
}

export async function scanFileListInput(files: FileList): Promise<LocalUsbMediaItem[]> {
  const items: LocalUsbMediaItem[] = [];
  const fileArray = Array.from(files).slice(0, 80);

  for (const file of fileArray) {
    const ext = getExtension(file.name);
    const isImage = IMAGE_EXTENSIONS.has(ext) || file.type.startsWith('image/');
    const isVideo = VIDEO_EXTENSIONS.has(ext) || file.type.startsWith('video/');
    if (!isImage && !isVideo) continue;

    const objectUrl = URL.createObjectURL(file);
    let dims: { width: number; height: number } | null = null;
    if (isImage) {
      dims = await probeImageDimensions(objectUrl);
    }

    items.push({
      id: `file_${file.name}_${file.size}`,
      name: file.name,
      relativePath: (file as File & { webkitRelativePath?: string }).webkitRelativePath || file.name,
      mediaType: isVideo ? 'video' : 'image',
      objectUrl,
      sizeBytes: file.size,
      width: dims?.width,
      height: dims?.height,
      sourceKind: 'file_input',
    });
  }
  return items;
}

export function formatBytes(bytes: number): string {
  if (!bytes) return '0 MB';
  const mb = bytes / (1024 * 1024);
  if (mb >= 1024) {
    return `${(mb / 1024).toFixed(2)} GB`;
  }
  return `${mb.toFixed(1)} MB`;
}
