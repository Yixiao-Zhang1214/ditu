export interface Trace {
  id: string;
  coordinates: [number, number]; // [lng, lat]
  mode: 'check-in' | 'documented';
  note?: string;
  photos?: string[];
  date: string;
  locationName: string;
  timestamp: number;
  userId: string;
}
