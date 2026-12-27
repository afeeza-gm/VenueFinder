'use client';

import { useState, useRef } from 'react';
import {
  UploadCloud,
  Image as ImageIcon,
  CheckCircle2,
  AlertCircle,
  Loader2,
  X,
  Link2,
  Sparkles,
} from 'lucide-react';
import { formatImageUrl } from '@/lib/venue-utils';

interface ImageUploaderProps {
  value: string;
  onChange: (url: string) => void;
  label?: string;
  helpText?: string;
}

export default function ImageUploader({
  value,
  onChange,
  label = 'Venue Cover Photo',
  helpText = 'Upload directly to Cloudinary storage or provide a web image URL.',
}: ImageUploaderProps) {
  const [isUploading, setIsUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [mode, setMode] = useState<'upload' | 'url'>('upload');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileUpload = async (file: File) => {
    // Basic file validations
    if (!file.type.startsWith('image/')) {
      setError('Please select a valid image file (JPEG, PNG, WEBP).');
      return;
    }

    if (file.size > 10 * 1024 * 1024) {
      setError('Image file is too large. Maximum size is 10MB.');
      return;
    }

    setIsUploading(true);
    setError(null);
    setSuccessMsg(null);

    try {
      const formData = new FormData();
      formData.append('file', file);

      const res = await fetch('/api/upload', {
        method: 'POST',
        body: formData,
      });

      const data = await res.json();

      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Upload failed');
      }

      onChange(data.url);
      setSuccessMsg('Uploaded to Cloudinary CDN successfully!');
      setTimeout(() => setSuccessMsg(null), 4000);
    } catch (err: any) {
      console.error('Upload error:', err);
      setError(err.message || 'Failed to upload photo to Cloudinary. Please try again.');
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      handleFileUpload(file);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const file = e.dataTransfer.files?.[0];
    if (file) {
      handleFileUpload(file);
    }
  };

  const isCloudinary = value?.includes('cloudinary.com') || value?.includes('res.cloudinary.com');

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <div>
          <label className="block font-semibold text-[#1D1D1F] text-xs">
            {label}
          </label>
          {helpText && (
            <p className="text-[11px] text-[#6E6E73] mt-0.5">{helpText}</p>
          )}
        </div>

        {/* Toggle between Direct Upload & Manual URL */}
        <div className="flex items-center bg-[#F5F5F7] p-0.5 rounded-lg text-[11px] font-medium">
          <button
            type="button"
            onClick={() => setMode('upload')}
            className={`px-2.5 py-1 rounded-md transition-colors ${
              mode === 'upload'
                ? 'bg-white text-[#1D1D1F] shadow-xs font-semibold'
                : 'text-[#6E6E73] hover:text-[#1D1D1F]'
            }`}
          >
            Cloudinary Upload
          </button>
          <button
            type="button"
            onClick={() => setMode('url')}
            className={`px-2.5 py-1 rounded-md transition-colors ${
              mode === 'url'
                ? 'bg-white text-[#1D1D1F] shadow-xs font-semibold'
                : 'text-[#6E6E73] hover:text-[#1D1D1F]'
            }`}
          >
            Direct URL
          </button>
        </div>
      </div>

      {/* Main Upload / Input Region */}
      {mode === 'upload' ? (
        <div
          onDragOver={handleDragOver}
          onDrop={handleDrop}
          onClick={() => !isUploading && fileInputRef.current?.click()}
          className={`relative border-2 border-dashed rounded-2xl p-6 text-center transition-colors cursor-pointer ${
            isUploading
              ? 'border-[#0E5341] bg-[#F5F5F7]/60 cursor-wait'
              : 'border-[#D2D2D7] hover:border-[#0E5341] bg-[#F5F5F7]/80 hover:bg-[#F5F5F7]/30'
          }`}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/avif"
            className="hidden"
            onChange={handleFileChange}
            disabled={isUploading}
          />

          <div className="flex flex-col items-center justify-center space-y-2">
            {isUploading ? (
              <>
                <Loader2 className="w-8 h-8 text-[#0E5341] animate-spin" />
                <div className="text-xs font-semibold text-[#1D1D1F]">
                  Uploading to Cloudinary CDN...
                </div>
                <div className="text-[11px] text-[#6E6E73]">
                  Optimizing resolution and responsive delivery
                </div>
              </>
            ) : (
              <>
                <div className="w-12 h-12 rounded-full bg-white shadow-xs border border-[#E5E5EA] flex items-center justify-center text-[#0E5341]">
                  <UploadCloud className="w-6 h-6" />
                </div>
                <div>
                  <span className="font-semibold text-xs text-[#0E5341] hover:underline">
                    Click to select photo
                  </span>{' '}
                  <span className="text-[#6E6E73] text-xs">or drag and drop</span>
                </div>
                <div className="text-[10px] text-[#6E6E73]">
                  PNG, JPG, or WEBP up to 10MB • Auto-stored in Cloudinary
                </div>
              </>
            )}
          </div>
        </div>
      ) : (
        <div>
          <div className="relative">
            <input
              type="url"
              value={value}
              onChange={(e) => onChange(e.target.value)}
              placeholder="https://images.unsplash.com/... or https://res.cloudinary.com/..."
              className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-[#D2D2D7] text-xs font-mono focus:outline-none focus:ring-2 focus:ring-[#0E5341] bg-white"
            />
            <Link2 className="w-4 h-4 text-[#6E6E73] absolute left-3 top-3" />
          </div>
        </div>
      )}

      {/* Success Notification */}
      {successMsg && (
        <div className="flex items-center space-x-2 text-xs text-[#0E5341] bg-[#E7F0ED] border border-[#B9D1C9] px-3 py-2 rounded-xl">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* Error Notification */}
      {error && (
        <div className="flex items-center space-x-2 text-xs text-[#C4153B] bg-[#C4153B]/10 border border-[#C4153B]/30 px-3 py-2 rounded-xl">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Current Image Preview */}
      {value && (
        <div className="relative rounded-2xl overflow-hidden border border-[#E5E5EA] bg-[#1D1D1F] group">
          <div className="aspect-video sm:aspect-21/9 w-full relative">
            <img
              src={formatImageUrl(value)}
              alt="Venue preview"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
              onError={() => setError('Could not load image from this URL. Please verify the link or upload a new photo.')}
            />
            <div className="absolute inset-0 bg-[#1D1D1F]/35 pointer-events-none" />
          </div>

          {/* Badges & Actions Overlay */}
          <div className="absolute top-3 left-3 flex items-center space-x-2">
            {isCloudinary ? (
              <span className="inline-flex items-center space-x-1 bg-black/70 backdrop-blur-md text-white text-[10px] font-semibold px-2.5 py-1 rounded-full border border-white/20">
                <Sparkles className="w-3 h-3 text-[#0E5341]" />
                <span>Cloudinary CDN</span>
              </span>
            ) : (
              <span className="inline-flex items-center space-x-1 bg-black/70 backdrop-blur-md text-white text-[10px] font-semibold px-2.5 py-1 rounded-full border border-white/20">
                <ImageIcon className="w-3 h-3 text-neutral-300" />
                <span>Web URL</span>
              </span>
            )}
          </div>

          <div className="absolute top-3 right-3 flex items-center space-x-1">
            <button
              type="button"
              onClick={() => onChange('')}
              className="p-1.5 rounded-full bg-black/60 hover:bg-black/90 text-white backdrop-blur-md transition-colors"
              title="Remove photo"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="absolute bottom-3 left-3 right-3 text-white text-[11px] truncate opacity-80 font-mono">
            {value}
          </div>
        </div>
      )}
    </div>
  );
}
