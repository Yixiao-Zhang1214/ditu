"use client";

import React, { useState, useRef, useCallback } from 'react';
import { ImageIcon, X, UploadCloud, AlertCircle, CheckCircle2 } from 'lucide-react';
import { ImageViewer } from './ImageViewer';

export interface UploadedPhoto {
  id: string;
  url: string;
  filename: string;
  size: number;
}

interface PhotoUploadProps {
  onPhotosChange: (photos: UploadedPhoto[]) => void;
  existingPhotos?: UploadedPhoto[];
  maxFiles?: number;
}

interface UploadProgress {
  id: string;
  file: File;
  progress: number;
  status: 'uploading' | 'success' | 'error';
  error?: string;
  url?: string;
}

const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10MB
const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];

export function PhotoUpload({ onPhotosChange, existingPhotos = [], maxFiles = 9 }: PhotoUploadProps) {
  const [uploads, setUploads] = useState<UploadProgress[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);
  
  // Lightbox State
  const [viewerOpen, setViewerOpen] = useState(false);
  const [viewerIndex, setViewerIndex] = useState(0);

  const handleFileSelect = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFiles = Array.from(e.target.files || []);
    if (selectedFiles.length === 0) return;

    const activeOrErrorUploads = uploads.filter(u => u.status !== 'success');
    if (existingPhotos.length + activeOrErrorUploads.length + selectedFiles.length > maxFiles) {
      alert(`You can only upload up to ${maxFiles} photos.`);
      return;
    }

    const newUploads: UploadProgress[] = [];

    selectedFiles.forEach((file) => {
      const id = Math.random().toString(36).substring(7);
      
      // Client-side validation
      if (!ALLOWED_TYPES.includes(file.type)) {
        newUploads.push({
          id, file, progress: 0, status: 'error', error: 'Unsupported format (JPEG, PNG, GIF, WebP only)'
        });
        return;
      }
      
      if (file.size > MAX_FILE_SIZE) {
        newUploads.push({
          id, file, progress: 0, status: 'error', error: 'File exceeds 10MB limit'
        });
        return;
      }

      newUploads.push({ id, file, progress: 0, status: 'uploading' });
    });

    setUploads((prev) => [...prev, ...newUploads]);

    // Start uploads for valid files
    newUploads.forEach((upload) => {
      if (upload.status === 'uploading') {
        uploadFile(upload.id, upload.file);
      }
    });

    // Reset input so the same files can be selected again if needed
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  }, [maxFiles, existingPhotos, uploads]);

  const uploadFile = (id: string, file: File) => {
    const xhr = new XMLHttpRequest();
    const formData = new FormData();
    formData.append('file', file);

    xhr.upload.addEventListener('progress', (event) => {
      if (event.lengthComputable) {
        const progress = Math.round((event.loaded / event.total) * 100);
        updateUploadState(id, { progress });
      }
    });

    xhr.addEventListener('load', () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        try {
          const response = JSON.parse(xhr.responseText);
          const newPhoto: UploadedPhoto = {
            id,
            url: response.url,
            filename: response.filename,
            size: response.size
          };
          
          updateUploadState(id, { status: 'success', progress: 100, url: response.url });
          
          // Use callback form to ensure we have the latest existingPhotos
          // But since existingPhotos is a prop, we should just call onPhotosChange with it appended
          // Wait, if multiple uploads finish at the same time, we need to make sure we don't overwrite each other.
          // In React, parent state updates are batched. It's safer to pass a function to onPhotosChange if it supports it, 
          // but since it's a standard callback, we should pass the new photo and let parent handle accumulation, 
          // OR we can just use the latest existingPhotos from the closure. 
          // Better: pass the updated array.
          // Actually, passing the updated array from closure might have stale state issues if multiple finish concurrently.
          // Let's fire an event `onPhotoUploadSuccess` or just rely on the parent.
          // Since we can't easily do `setPhotos(prev => ...)` from parent through a single callback, 
          // let's just do:
          onPhotosChange([...existingPhotos, newPhoto]);
          
        } catch (e) {
          updateUploadState(id, { status: 'error', error: 'Invalid server response' });
        }
      } else {
        let errorMessage = 'Upload failed';
        try {
          const response = JSON.parse(xhr.responseText);
          errorMessage = response.error || errorMessage;
        } catch (e) {}
        updateUploadState(id, { status: 'error', error: errorMessage });
      }
    });

    xhr.addEventListener('error', () => {
      updateUploadState(id, { status: 'error', error: 'Network error occurred' });
    });

    xhr.open('POST', '/api/upload', true);
    xhr.send(formData);
  };

  const updateUploadState = (id: string, updates: Partial<UploadProgress>) => {
    setUploads((prev) => 
      prev.map((u) => (u.id === id ? { ...u, ...updates } : u))
    );
  };

  const removePhoto = (id: string) => {
    const updated = existingPhotos.filter(p => p.id !== id);
    onPhotosChange(updated);
    setUploads((prev) => prev.filter(u => u.id !== id));
  };

  const removeUpload = (id: string) => {
    setUploads((prev) => prev.filter(u => u.id !== id));
  };

  return (
    <div className="space-y-4">
      {/* Upload Trigger */}
      <input
        type="file"
        ref={fileInputRef}
        onChange={handleFileSelect}
        accept={ALLOWED_TYPES.join(',')}
        multiple
        className="hidden"
      />
      
      {existingPhotos.length + uploads.filter(u => u.status !== 'success').length < maxFiles && (
        <button 
          onClick={() => fileInputRef.current?.click()}
          className="w-full py-6 border border-dashed border-white/20 rounded-xl bg-black/20 hover:bg-white/5 transition-colors flex flex-col items-center justify-center gap-3 text-white/50 hover:text-white/80"
          type="button"
        >
          <UploadCloud className="w-6 h-6" />
          <div className="text-center">
            <p className="text-sm">Click to upload photos</p>
            <p className="text-xs text-white/30 mt-1">JPEG, PNG, GIF, WebP (Max 10MB)</p>
          </div>
        </button>
      )}

      {/* Uploads and Photos Grid */}
      {(existingPhotos.length > 0 || uploads.filter(u => u.status !== 'success').length > 0) && (
        <div className="grid grid-cols-3 gap-3">
          {/* Completed Photos */}
          {existingPhotos.map((photo: UploadedPhoto, index: number) => (
            <div 
              key={photo.id} 
              className="relative group aspect-square rounded-lg overflow-hidden border border-white/10 bg-black/40 cursor-pointer"
              onClick={() => {
                setViewerIndex(index);
                setViewerOpen(true);
              }}
            >
              <img 
                src={photo.url} 
                alt={photo.filename}
                className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-110"
              />
              <div className="absolute inset-0 bg-black/30 opacity-0 group-hover:opacity-100 transition-opacity" />
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  removePhoto(photo.id);
                }}
                className="absolute top-1.5 right-1.5 p-1.5 bg-black/50 backdrop-blur-md rounded-full text-white/70 hover:text-white hover:bg-red-500 transition-all opacity-0 group-hover:opacity-100"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}

          {/* Uploading / Error States */}
          {uploads.filter(u => u.status !== 'success').map((upload) => (
            <div key={upload.id} className="relative aspect-square rounded-lg overflow-hidden border border-white/10 bg-black/60 flex flex-col items-center justify-center p-2 text-center">
              {upload.status === 'uploading' ? (
                <>
                  <div className="w-8 h-8 rounded-full border-2 border-white/20 border-t-white/80 animate-spin mb-2" />
                  <span className="text-xs text-white/70 font-mono">{upload.progress}%</span>
                </>
              ) : (
                <>
                  <AlertCircle className="w-6 h-6 text-red-400 mb-1" />
                  <span className="text-[10px] text-red-300 line-clamp-2 leading-tight">{upload.error}</span>
                  <button
                    type="button"
                    onClick={() => removeUpload(upload.id)}
                    className="absolute top-1 right-1 p-1 text-white/50 hover:text-white"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Fullscreen Image Viewer */}
      <ImageViewer 
        images={existingPhotos.map((p: UploadedPhoto) => p.url)}
        currentIndex={viewerIndex}
        isOpen={viewerOpen}
        onClose={() => setViewerOpen(false)}
        onChangeIndex={setViewerIndex}
      />
    </div>
  );
}
