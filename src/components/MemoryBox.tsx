import { useState } from 'react';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription, SheetFooter, SheetClose } from '@/components/ui/sheet';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { MapPin, Image as ImageIcon, Check, X } from 'lucide-react';
import { PhotoUpload, UploadedPhoto } from './PhotoUpload';
import { useEffect } from 'react';
import { Trace } from '@/types';

interface MemoryBoxProps {
  isOpen: boolean;
  onClose: () => void;
  selectedLocation: { lng: number; lat: number; name?: string } | null;
  onSaveTrace: (trace: any) => void;
  initialData?: Trace | null;
}

export function MemoryBox({ isOpen, onClose, selectedLocation, onSaveTrace, initialData }: MemoryBoxProps) {
  const [mode, setMode] = useState<'check-in' | 'documented'>('check-in');
  const [note, setNote] = useState('');
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [photos, setPhotos] = useState<UploadedPhoto[]>([]);

  // Pre-fill form when editing
  useEffect(() => {
    if (isOpen) {
      if (initialData) {
        setMode(initialData.mode);
        setNote(initialData.note || '');
        setDate(initialData.date);
        if (initialData.photos && initialData.photos.length > 0) {
          setPhotos(initialData.photos.map((url, i) => ({
            id: `initial-${i}`,
            url,
            filename: url.split('/').pop() || 'photo',
            size: 0
          })));
        } else {
          setPhotos([]);
        }
      } else {
        // Reset form for new trace
        setMode('check-in');
        setNote('');
        setDate(new Date().toISOString().split('T')[0]);
        setPhotos([]);
      }
    }
  }, [isOpen, initialData]);

  const handleSave = () => {
    if (!selectedLocation && !initialData) return;
    
    // Use initialData coords if editing without changing location
    const lng = selectedLocation?.lng ?? initialData?.coordinates[0];
    const lat = selectedLocation?.lat ?? initialData?.coordinates[1];
    const locName = selectedLocation?.name ?? initialData?.locationName ?? 'Unknown Location';

    if (lng === undefined || lat === undefined) return;
    
    onSaveTrace({
      id: initialData?.id || Date.now().toString(),
      coordinates: [lng, lat],
      mode,
      note: mode === 'documented' ? note : undefined,
      photos: mode === 'documented' ? photos.map(p => p.url) : [],
      date,
      locationName: locName,
      timestamp: initialData?.timestamp || Date.now()
    });
    
    onClose();
  };

  return (
    <Sheet open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <SheetContent 
        side="right" 
        className="w-full sm:max-w-md md:w-[40%] bg-zinc-950/80 backdrop-blur-xl border-l border-white/10 text-white p-0 flex flex-col"
      >
        <div className="p-6 border-b border-white/10">
          <SheetHeader className="text-left">
            <SheetTitle className="text-2xl font-light tracking-widest text-white/90 flex items-center gap-2">
              <MapPin className="w-5 h-5 text-white/50" />
              {selectedLocation?.name || initialData?.locationName || (initialData ? 'EDIT TRACE' : 'NEW TRACE')}
            </SheetTitle>
            <SheetDescription className="text-white/50 font-mono text-xs mt-2">
              {selectedLocation && typeof selectedLocation.lat === 'number' && typeof selectedLocation.lng === 'number'
                ? `${selectedLocation.lat.toFixed(4)}°N, ${selectedLocation.lng.toFixed(4)}°E`
                : initialData 
                  ? `${initialData.coordinates[1].toFixed(4)}°N, ${initialData.coordinates[0].toFixed(4)}°E`
                  : 'Select a location on the map'}
            </SheetDescription>
          </SheetHeader>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-8">
          {/* Mode Selection */}
          <div className="space-y-3">
            <label className="text-xs font-mono text-white/50 tracking-wider uppercase">Record Mode</label>
            <div className="grid grid-cols-2 gap-3">
              <button
                onClick={() => setMode('check-in')}
                className={`p-4 rounded-xl border transition-all duration-300 flex flex-col items-center justify-center gap-2 ${
                  mode === 'check-in' 
                    ? 'bg-white/10 border-white/30 text-white shadow-[0_0_15px_rgba(255,255,255,0.1)]' 
                    : 'bg-black/40 border-white/5 text-white/40 hover:bg-white/5 hover:text-white/70'
                }`}
              >
                <div className="w-2 h-2 rounded-full bg-white/80 shadow-[0_0_8px_rgba(255,255,255,0.8)]" />
                <span className="text-sm font-medium">Just Checked In</span>
              </button>
              
              <button
                onClick={() => setMode('documented')}
                className={`p-4 rounded-xl border transition-all duration-300 flex flex-col items-center justify-center gap-2 ${
                  mode === 'documented' 
                    ? 'bg-white/10 border-white/30 text-white shadow-[0_0_15px_rgba(255,255,255,0.1)]' 
                    : 'bg-black/40 border-white/5 text-white/40 hover:bg-white/5 hover:text-white/70'
                }`}
              >
                <div className="w-2 h-2 rounded-full bg-blue-400/80 shadow-[0_0_8px_rgba(96,165,250,0.8)] animate-pulse" />
                <span className="text-sm font-medium">Documented</span>
              </button>
            </div>
          </div>

          {/* Date Input */}
          <div className="space-y-3">
            <label className="text-xs font-mono text-white/50 tracking-wider uppercase">Date</label>
            <Input 
              type="date" 
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="bg-black/40 border-white/10 text-white focus-visible:ring-white/20 focus-visible:border-white/30"
            />
          </div>

          {/* Documented Fields */}
          {mode === 'documented' && (
            <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
              <div className="space-y-3">
                <label className="text-xs font-mono text-white/50 tracking-wider uppercase">Memory Note</label>
                <Textarea 
                  placeholder="Write your memories here..."
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  className="min-h-[150px] bg-black/40 border-white/10 text-white focus-visible:ring-white/20 focus-visible:border-white/30 resize-none"
                />
              </div>
              
              <div className="space-y-3">
                <label className="text-xs font-mono text-white/50 tracking-wider uppercase">Media</label>
                <PhotoUpload 
                  onPhotosChange={setPhotos} 
                  existingPhotos={photos} 
                  maxFiles={9}
                />
              </div>
            </div>
          )}
        </div>

        <div className="p-6 border-t border-white/10 bg-black/40">
          <Button 
            onClick={handleSave}
            disabled={!selectedLocation && !initialData}
            className="w-full bg-white text-black hover:bg-white/90 h-12 text-sm tracking-wider"
          >
            <Check className="w-4 h-4 mr-2" />
            {initialData ? 'UPDATE TRACE' : 'LIGHT UP TRACE'}
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  );
}