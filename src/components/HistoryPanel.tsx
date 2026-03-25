import React, { useMemo } from 'react';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from '@/components/ui/sheet';
import { Trace } from '@/types';
import { MapPin, Calendar, Edit2, Trash2, Plus, Clock, Navigation } from 'lucide-react';

interface HistoryPanelProps {
  isOpen: boolean;
  onClose: () => void;
  traces: Trace[];
  filterLocation?: { lng: number; lat: number; name: string } | null;
  onEdit: (trace: Trace) => void;
  onDelete: (id: string) => void;
  onAddAtLocation: (lng: number, lat: number, name: string) => void;
  onLocate: (lng: number, lat: number) => void;
}

export function HistoryPanel({ 
  isOpen, 
  onClose, 
  traces, 
  filterLocation, 
  onEdit, 
  onDelete,
  onAddAtLocation,
  onLocate
}: HistoryPanelProps) {
  
  // Filter and sort traces (newest first)
  const displayTraces = useMemo(() => {
    let filtered = traces;
    
    if (filterLocation) {
      filtered = traces.filter(
        t => t.coordinates[0] === filterLocation.lng && t.coordinates[1] === filterLocation.lat
      );
    }
    
    return [...filtered].sort((a, b) => b.timestamp - a.timestamp);
  }, [traces, filterLocation]);

  return (
    <Sheet open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <SheetContent 
        side="left" 
        className="w-full sm:max-w-md md:w-[40%] bg-zinc-950/90 backdrop-blur-xl border-r border-white/10 text-white p-0 flex flex-col"
      >
        <div className="p-6 border-b border-white/10 flex justify-between items-start">
          <SheetHeader className="text-left">
            <SheetTitle className="text-2xl font-light tracking-widest text-white/90 flex items-center gap-2">
              <Clock className="w-5 h-5 text-white/50" />
              {filterLocation ? filterLocation.name || 'Location History' : 'ALL TRACES'}
            </SheetTitle>
            <SheetDescription className="text-white/50 font-mono text-xs mt-2">
              {filterLocation 
                ? `${displayTraces.length} records at this location`
                : `${displayTraces.length} total records saved`}
            </SheetDescription>
          </SheetHeader>
          
          {filterLocation && (
            <button
              onClick={() => onAddAtLocation(filterLocation.lng, filterLocation.lat, filterLocation.name)}
              className="px-4 py-2 bg-white/10 hover:bg-white/20 text-white text-xs tracking-wider rounded-full transition-colors flex items-center gap-2"
            >
              <Plus className="w-3 h-3" />
              ADD RECORD
            </button>
          )}
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {displayTraces.length === 0 ? (
            <div className="text-center py-20 text-white/30 font-mono text-sm">
              No records found.
            </div>
          ) : (
            <div className="relative border-l border-white/10 ml-3 space-y-8 pb-8">
              {displayTraces.map((trace) => (
                <div key={trace.id} className="relative pl-6">
                  {/* Timeline dot */}
                  <div className={`absolute -left-[5px] top-1 w-2.5 h-2.5 rounded-full border-2 border-zinc-950 ${trace.mode === 'documented' ? 'bg-blue-400' : 'bg-white'}`} />
                  
                  <div className="bg-black/40 border border-white/10 rounded-xl p-4 space-y-3 hover:border-white/20 transition-colors group">
                    <div className="flex justify-between items-start">
                      <div>
                        <h4 className="font-medium text-white/90 flex items-center gap-2">
                          <MapPin className="w-3.5 h-3.5 text-white/40" />
                          {trace.locationName}
                        </h4>
                        <div className="text-xs text-white/50 font-mono mt-1 flex items-center gap-2">
                          <Calendar className="w-3 h-3" />
                          {trace.date}
                        </div>
                      </div>
                      
                      {/* Actions */}
                      <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                        <button 
                          onClick={() => onLocate(trace.coordinates[0], trace.coordinates[1])}
                          className="p-1.5 text-white/40 hover:text-white hover:bg-white/10 rounded-md transition-colors"
                          title="Locate on map"
                        >
                          <Navigation className="w-3.5 h-3.5" />
                        </button>
                        <button 
                          onClick={() => onEdit(trace)}
                          className="p-1.5 text-white/40 hover:text-blue-400 hover:bg-blue-400/10 rounded-md transition-colors"
                          title="Edit record"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button 
                          onClick={() => {
                            if (window.confirm('Are you sure you want to delete this trace?')) {
                              onDelete(trace.id);
                            }
                          }}
                          className="p-1.5 text-white/40 hover:text-red-400 hover:bg-red-400/10 rounded-md transition-colors"
                          title="Delete record"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    {trace.mode === 'documented' && (
                      <>
                        {trace.note && (
                          <p className="text-sm text-white/70 leading-relaxed bg-white/5 p-3 rounded-lg border border-white/5">
                            {trace.note}
                          </p>
                        )}
                        
                        {trace.photos && trace.photos.length > 0 && (
                          <div className="flex gap-2 overflow-x-auto pb-2 snap-x">
                            {trace.photos.map((photo, idx) => (
                              <div key={idx} className="shrink-0 relative w-16 h-16 rounded-md overflow-hidden border border-white/10">
                                <img src={photo} alt={`Photo ${idx}`} className="w-full h-full object-cover" />
                              </div>
                            ))}
                          </div>
                        )}
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}