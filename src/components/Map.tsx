"use client";

import { useState, useRef, useEffect, useMemo } from 'react';
import Map, { NavigationControl, MapRef, Source, Layer, MapLayerMouseEvent, Marker } from 'react-map-gl/maplibre';
import 'maplibre-gl/dist/maplibre-gl.css';
import bbox from '@turf/bbox';
import union from '@turf/union';
import type { FeatureCollection, Feature, Polygon, MultiPolygon } from 'geojson';
import { MemoryBox } from './MemoryBox';
import { HistoryPanel } from './HistoryPanel';
import { resolveCapitalCoordinate } from '@/utils/geoUtils';
import { Trace } from '@/types';
import { List } from 'lucide-react';

// Using CartoDB Dark Matter style which is free and doesn't require a token for basic usage
const MAP_STYLE = "https://basemaps.cartocdn.com/gl/dark-matter-gl-style/style.json";

// User configuration for multi-user support
const USER_CONFIGS = {
  'me': {
    color: '#FFFF00', // Bright Yellow as requested
    label: 'My Traces'
  },
  'partner': {
    color: '#00FFFF', // Cyan
    label: 'Partner Traces'
  }
};

// Define preset views based on the PRD L1 and L2 requirements
const PRESET_VIEWS = {
  world: {
    longitude: 104.1954, // Centered over China but zoomed out
    latitude: 35.8617,
    zoom: 1.5,
    pitch: 0,
    bearing: 0,
    transitionDuration: 2000 // 2 seconds smooth transition
  },
  china: {
    longitude: 104.1954,
    latitude: 35.8617,
    zoom: 3.8, // Zoomed in to fit China
    pitch: 30, // Slight 3D tilt for better visual hierarchy
    bearing: 0,
    transitionDuration: 2000
  }
};

export default function TracesMap() {
  const mapRef = useRef<MapRef>(null);
  const [activeView, setActiveView] = useState<'world' | 'china' | 'province'>('china');
  const [viewState, setViewState] = useState({
    longitude: PRESET_VIEWS.china.longitude,
    latitude: PRESET_VIEWS.china.latitude,
    zoom: PRESET_VIEWS.china.zoom,
    pitch: PRESET_VIEWS.china.pitch,
    bearing: PRESET_VIEWS.china.bearing
  });
  
  const [hoveredProvinceId, setHoveredProvinceId] = useState<string | null>(null);
  const [hoveredCityId, setHoveredCityId] = useState<string | null>(null);
  const [hoveredCountryId, setHoveredCountryId] = useState<string | null>(null);
  const [chinaGeoJSON, setChinaGeoJSON] = useState<FeatureCollection | null>(null);
  const [chinaBoundaryGeoJSON, setChinaBoundaryGeoJSON] = useState<FeatureCollection | null>(null);
  const [worldGeoJSON, setWorldGeoJSON] = useState<FeatureCollection | null>(null);
  const [activeProvinceGeoJSON, setActiveProvinceGeoJSON] = useState<FeatureCollection | null>(null);
  const [activeProvinceId, setActiveProvinceId] = useState<string | null>(null);
  const [activeCountryId, setActiveCountryId] = useState<string | null>(null);
  const [activeCountryGeoJSON, setActiveCountryGeoJSON] = useState<FeatureCollection | null>(null);
  const [hoveredSubregionId, setHoveredSubregionId] = useState<string | null>(null);
  
  // Hover Tooltip State
  const [cursorPosition, setCursorPosition] = useState<{x: number, y: number} | null>(null);
  const [hoveredLabel, setHoveredLabel] = useState<string | null>(null);

  // Trace related states
  const [traces, setTraces] = useState<Trace[]>([]);
  const [isMemoryBoxOpen, setIsMemoryBoxOpen] = useState(false);
  const [selectedLocation, setSelectedLocation] = useState<{lng: number, lat: number, name?: string} | null>(null);
  const [isAddingTrace, setIsAddingTrace] = useState(false);
  
  // History and Editing state
  const [isHistoryOpen, setIsHistoryOpen] = useState(false);
  const [historyFilterLocation, setHistoryFilterLocation] = useState<{lng: number, lat: number, name: string} | null>(null);
  const [editingTrace, setEditingTrace] = useState<Trace | null>(null);
  
  // Multi-user state
  const [activeUserLayer, setActiveUserLayer] = useState<'all' | 'me' | 'partner'>('all');
  const [animationTime, setAnimationTime] = useState(0);

  useEffect(() => {
    // Load China province GeoJSON data
    fetch('/data/china.json')
      .then(res => res.json())
      .then(data => {
        setChinaGeoJSON(data);
        
        // Calculate outer boundary of China by unioning all provinces
        // This prevents internal province borders from showing up when we just want the country outline
        try {
          if (data && data.features && data.features.length > 0) {
            // Create a collection of all polygons to union
            const polygons: any[] = [];
            data.features.forEach((feature: any) => {
              if (feature.geometry && (feature.geometry.type === 'Polygon' || feature.geometry.type === 'MultiPolygon')) {
                polygons.push(feature);
              }
            });
            
            if (polygons.length > 0) {
              // We'll use a simpler approach for the border since @turf/union is complaining about types
              // We'll just hide the internal borders in the visual layer, and for the hover layer
              // we will use the original world map border (which is just an outline) BUT
              // wait, the world map border has incorrect boundaries.
              // For now, let's just accept the internal borders on hover, OR simply use opacity 0
              // and let the fill color show the hover state (which is often cleaner anyway).
              // Let's actually use the union, but just cast as any to bypass the strict type check
              let combined = polygons[0];
              for (let i = 1; i < polygons.length; i++) {
                try {
                  // Turf union expects a FeatureCollection in some versions, and two features in others
                  // Let's use the two feature approach which is standard for newer @turf/union
                  const tempCombined = (union as any)({
                    type: "FeatureCollection",
                    features: [combined, polygons[i]]
                  });
                  if (tempCombined) {
                    combined = tempCombined;
                  }
                } catch (_unionErr) {
                  try {
                    // Fallback for different version signature
                    const tempCombined2 = (union as any)(combined, polygons[i]);
                    if (tempCombined2) combined = tempCombined2;
                  } catch (e2) {
                    console.warn("Skipping problematic polygon in union:", i, e2);
                  }
                }
              }
              
              setChinaBoundaryGeoJSON({
                type: 'FeatureCollection',
                features: [{
                  ...combined,
                  id: 'CHN',
                  properties: { name: 'China' }
                }]
              });
            }
          }
        } catch (e) {
          console.error("Failed to generate China outer boundary", e);
          // Fallback to original data if union fails
          setChinaBoundaryGeoJSON(data);
        }
      })
      .catch(err => console.error("Failed to load China GeoJSON", err));

    // Load World GeoJSON data
    fetch('/data/world.json')
      .then(res => res.json())
      .then(data => setWorldGeoJSON(data))
      .catch(err => console.error("Failed to load World GeoJSON", err));

    // No need to load nine_dash_line.json anymore, we use the one built into china.json
  }, []);

  const filteredTraces = useMemo(() => {
    return traces.filter(t => 
      activeUserLayer === 'all' || t.userId === activeUserLayer
    );
  }, [traces, activeUserLayer]);

  // Group traces by exact location so we only render one marker per location
  // Clicking the marker will open the history panel filtered for that location
  const groupedTraces = useMemo(() => {
    const groups: Record<string, Trace[]> = {};
    filteredTraces.forEach(t => {
      const key = `${t.coordinates[0]},${t.coordinates[1]}`;
      if (!groups[key]) groups[key] = [];
      groups[key].push(t);
    });
    return Object.values(groups);
  }, [filteredTraces]);

  const fetchProvinceCities = async (adcode: string) => {
    try {
      // Fetch city-level data for the specific province from Aliyun DataV API
      const response = await fetch(`https://geo.datav.aliyun.com/areas_v3/bound/${adcode}_full.json`);
      if (!response.ok) throw new Error('Network response was not ok');
      const data = await response.json();
      setActiveProvinceGeoJSON(data);
    } catch (error) {
      console.error("Failed to load city GeoJSON for province", error);
      // Fallback: try without '_full' if it's a direct city level without children
      try {
        const fallbackResponse = await fetch(`https://geo.datav.aliyun.com/areas_v3/bound/${adcode}.json`);
        const fallbackData = await fallbackResponse.json();
        setActiveProvinceGeoJSON(fallbackData);
      } catch (fallbackError) {
        console.error("Fallback failed too", fallbackError);
      }
    }
  };

  const fetchCountrySubregions = async (countryId: string) => {
    try {
      // Fetch sub-region data for the specific country
      // Note: In a real production app, you would have a more comprehensive data source or API.
      // For this demo, we are loading static files for a few key countries.
      // The countryId from the world.json might be ISO 3166-1 alpha-3 code (e.g., USA, JPN) or name.
      
      console.log(`Fetching sub-regions for country ID: ${countryId}`);
      
      let filename = '';
      if (countryId === 'USA' || countryId === 'United States of America' || countryId === 'US') filename = 'USA.json';
      else if (countryId === 'JPN' || countryId === 'Japan') filename = 'JPN.json';
      else if (countryId === 'AUS' || countryId === 'Australia') filename = 'AUS.json';
      else if (countryId === 'IND' || countryId === 'India') filename = 'IND.json';
      
      if (!filename) {
        // Log all available properties to help debug why matching failed
        console.warn(`No sub-region data mapping found for country: ${countryId}.`);
        setActiveCountryGeoJSON(null);
        return;
      }

      const response = await fetch(`/data/countries/${filename}`);
      if (!response.ok) throw new Error('Network response was not ok');
      const data = await response.json();
      
      // Add unique IDs to features if they don't have them, using name or other properties
      // This is crucial for hover effects to work properly
      if (data && data.features) {
        data.features = data.features.map((f: any, index: number) => {
          if (!f.id) {
            f.id = f.properties.name || f.properties.iso_3166_2 || `subregion-${index}`;
          }
          return f;
        });
      }
      
      setActiveCountryGeoJSON(data);
    } catch (error) {
      console.error("Failed to load sub-region GeoJSON for country", error);
      setActiveCountryGeoJSON(null);
    }
  };

  const handleViewChange = (view: 'world' | 'china') => {
    setActiveView(view);
    if (view === 'china' || view === 'world') {
      setActiveProvinceGeoJSON(null);
      setActiveProvinceId(null);
      setActiveCountryId(null);
      setActiveCountryGeoJSON(null);
    }
    if (mapRef.current) {
      mapRef.current.flyTo({
        center: [PRESET_VIEWS[view].longitude, PRESET_VIEWS[view].latitude],
        zoom: PRESET_VIEWS[view].zoom,
        pitch: PRESET_VIEWS[view].pitch,
        bearing: PRESET_VIEWS[view].bearing,
        duration: PRESET_VIEWS[view].transitionDuration,
        essential: true // this animation is considered essential with respect to prefers-reduced-motion
      });
    }
  };

  const onMapClick = (event: MapLayerMouseEvent) => {
    // If we are in "Add Trace" mode, clicking anywhere on the map will open the memory box
    if (isAddingTrace) {
      let locationName = 'Unknown Location';
      let targetLng = event.lngLat.lng;
      let targetLat = event.lngLat.lat;

      if (event.features && event.features.length > 0) {
        // Only snap to administrative centers if clicking on recognized map layers
        const validLayers = ['world-fills', 'province-fills', 'subregion-fills', 'city-fills', 'china-overlay-fill'];
        const feature = event.features.find((f: any) => validLayers.includes(f.layer.id));
        
        if (feature) {
          locationName = feature.properties?.name || feature.properties?.name_en || locationName;
          
          // Apply snapping logic: Country -> Capital, Province -> Provincial Capital
          const capitalCoords = resolveCapitalCoordinate(feature);
          if (capitalCoords && (capitalCoords[0] !== 0 || capitalCoords[1] !== 0)) {
            targetLng = Number(capitalCoords[0]);
            targetLat = Number(capitalCoords[1]);
          }
        }
      }

      setSelectedLocation({
        lng: Number(targetLng),
        lat: Number(targetLat),
        name: locationName
      });
      setIsMemoryBoxOpen(true);
      setIsAddingTrace(false); // Turn off the mode after selection
      return;
    }

    if (!event.features || event.features.length === 0) return;
    
    const feature = event.features[0];
    
    // Handle clicking on a province
    if (feature.layer.id === 'province-fills' && activeView !== 'province') {
      const adcode = feature.properties.adcode;
      setActiveView('province');
      setActiveProvinceId(adcode);
      
      // Calculate bounding box of the clicked province
      const [minLng, minLat, maxLng, maxLat] = bbox(feature);
      
      if (mapRef.current) {
        mapRef.current.fitBounds(
          [
            [minLng, minLat],
            [maxLng, maxLat]
          ],
          { padding: 40, duration: 1500, pitch: 45 }
        );
      }
      
      // Fetch city data for this province
      fetchProvinceCities(adcode);
    }
    
    // Handle clicking on China overlay (L1 China View)
    if (feature.layer.id === 'china-overlay-fill') {
      if (!isAddingTrace) {
        // Navigation: Go to China View
        handleViewChange('china');
        return;
      }
      // If adding trace, let it fall through to capital snapping logic
    }
    
    // Handle clicking on a world country
    if (feature.layer.id === 'world-fills') {
      const countryId = feature.id || feature.properties.name;
      
      // If adding trace, let it fall through to capital snapping
      if (isAddingTrace) {
         // Special handling for China in Add Trace mode: snap to Beijing
         if (countryId === 'CHN' || feature.properties.name === 'China') {
            // Let the general logic below handle it using resolveCapitalCoordinate
         }
      } else {
        // Normal navigation mode
        
        // If we are already viewing a country, and clicked a DIFFERENT country, switch to it
        if (activeCountryId && activeCountryId !== countryId) {
           console.log(`Switching from ${activeCountryId} to ${countryId}`);
           // Reset subregion state first to avoid stale data render
           setActiveCountryGeoJSON(null);
        }

        // Skip if it's China (China has its own detailed view)
        // BUT make sure we only skip logic, not block interaction if we want to switch views
        if (countryId === 'CHN' || feature.properties.name === 'China' || feature.properties.name === 'Taiwan') {
           handleViewChange('china');
           return;
        }
  
        setActiveCountryId(countryId);
        
        // Calculate bounding box of the clicked country
        const [minLng, minLat, maxLng, maxLat] = bbox(feature);
        
        if (mapRef.current) {
          mapRef.current.fitBounds(
            [
              [minLng, minLat],
              [maxLng, maxLat]
            ],
            { padding: 40, duration: 1500, pitch: 45 }
          );
        }
        
        // Try to load sub-regions for this country
        fetchCountrySubregions(countryId);
        return; // Stop here if navigating
      }
    }

    // Handle clicking on a sub-region (e.g., US State, Japan Prefecture)
    if (feature.layer.id === 'subregion-fills') {
      const subregionId = feature.id || feature.properties.name || feature.properties.iso_3166_2;
      console.log('Clicked sub-region:', subregionId, feature.properties.name);
      
      // Calculate bounding box of the clicked sub-region
      const [minLng, minLat, maxLng, maxLat] = bbox(feature);
      
      if (mapRef.current) {
        mapRef.current.fitBounds(
          [
            [minLng, minLat],
            [maxLng, maxLat]
          ],
          { padding: 40, duration: 1500, pitch: 45 }
        );
      }
      
      // Here you would fetch next level data (e.g. US Counties) if available
      // For now, we just zoom in to mimic the "province click" behavior
    }

    // Handle clicking on a city (for future interactions, e.g. L4)
    if (feature.layer.id === 'city-fills') {
      console.log('Clicked city:', feature.properties.name);
      // Here we could add logic to zoom into a specific city if needed
    }
  };

  const onMapDblClick = (event: MapLayerMouseEvent) => {
    // Prevent default map zoom on double click if we hit a feature
    if (event.features && event.features.length > 0) {
      const validLayers = ['city-fills', 'subregion-fills', 'china-overlay-fill'];
      const feature = event.features.find((f: any) => validLayers.includes(f.layer.id));
      
      if (feature) {
        event.preventDefault(); // Stop map from zooming
        
        let locationName = feature.properties?.name || feature.properties?.name_en || 'Unknown Location';
        let targetLng = event.lngLat.lng;
        let targetLat = event.lngLat.lat;

        // Apply snapping logic
        const capitalCoords = resolveCapitalCoordinate(feature);
        if (capitalCoords && (capitalCoords[0] !== 0 || capitalCoords[1] !== 0)) {
          targetLng = Number(capitalCoords[0]);
          targetLat = Number(capitalCoords[1]);
        }

        setSelectedLocation({
          lng: Number(targetLng),
          lat: Number(targetLat),
          name: locationName
        });
        
        // Open memory box directly without needing to be in "isAddingTrace" mode
        setIsMemoryBoxOpen(true);
      }
    }
  };

  return (
    <div className="absolute inset-0 w-full h-full bg-zinc-950">
      <Map
        ref={mapRef}
        {...viewState}
        onMove={evt => setViewState(evt.viewState)}
        mapStyle={MAP_STYLE}
        style={{ width: '100%', height: '100%' }}
        minZoom={1}
        maxZoom={15}
        interactiveLayerIds={
          activeView === 'province' 
            ? ['city-fills', 'province-fills', 'world-fills'] // Allow switching provinces or countries
            : activeView === 'china' 
              ? ['province-fills', 'world-fills'] 
              : activeView === 'world'
                // KEY FIX: Always keep world-fills interactive so we can click other countries
                // We prioritize subregion-fills if they exist (rendered on top), but world-fills must be there
                // Added china-overlay-fill for correct China interaction in world view
                ? activeCountryId ? ['subregion-fills', 'china-overlay-fill', 'world-fills'] : ['china-overlay-fill', 'world-fills']
                : []
        }
        onClick={onMapClick}
        onDblClick={onMapDblClick}
        onMouseMove={(e) => {
          // Update cursor position for tooltip
          setCursorPosition({ x: e.point.x, y: e.point.y });

          if (e.features && e.features.length > 0) {
            const feature = e.features[0];
            let label = null;

            if (activeView === 'province') {
              setHoveredCityId(feature.properties?.adcode || null);
              label = feature.properties?.name;
            } else if (activeView === 'world' || activeView === 'china') {
              // If we are zoomed into a country (activeCountryId is set), we prioritize subregions
              // BUT we also need to allow hovering other countries
              if (activeCountryId && activeView === 'world') {
                // Check what we are hovering over
                if (feature.layer.id === 'subregion-fills') {
                   const subId = feature.id || feature.properties.name || feature.properties.iso_3166_2;
                   setHoveredSubregionId(subId || null);
                   setHoveredCountryId(null); // Clear country hover if inside subregion
                   label = feature.properties?.name;
                } else if (feature.layer.id === 'china-overlay-fill') {
                   // Hovering China overlay in World View -> Highlight all of China
                   setHoveredCountryId('CHN');
                   label = 'China';
                   setHoveredSubregionId(null);
                } else if (feature.layer.id === 'world-fills') {
                   // Hovering over another country while one is active
                   const countryId = feature.id || feature.properties?.name;
                   // Don't highlight the currently active country as a whole (it's already broken down)
                   if (countryId !== activeCountryId) {
                      setHoveredCountryId(countryId || null);
                      label = feature.properties?.name || feature.properties?.name_en;
                   } else {
                      setHoveredCountryId(null);
                   }
                   setHoveredSubregionId(null);
                }
              } else {
                // Otherwise we hover countries or provinces
                if (feature.layer.id === 'province-fills') {
                   setHoveredProvinceId(feature.properties?.adcode || null);
                   setHoveredCountryId(null);
                   label = feature.properties?.name;
                } else if (feature.layer.id === 'china-overlay-fill') {
                   // Hovering China overlay in World View -> Highlight all of China
                   setHoveredCountryId('CHN');
                   label = 'China';
                   setHoveredProvinceId(null);
                } else if (feature.layer.id === 'world-fills') {
                   const countryId = feature.id || feature.properties?.name;
                   // Allow hovering China in world view if in "Add Trace" mode
                   // OR if we are in normal navigation mode (to allow clicking it to switch view)
                   if (isAddingTrace || (countryId === 'CHN' || feature.properties?.name === 'China' || feature.properties?.name === 'Taiwan')) {
                      // Normalize ID to CHN for consistency
                      setHoveredCountryId('CHN');
                      label = 'China'; // Unified label
                   } else {
                      // Normal navigation for other countries
                      if (countryId !== 'CHN' && feature.properties?.name !== 'China' && feature.properties?.name !== 'Taiwan') {
                        setHoveredCountryId(countryId || null);
                        label = feature.properties?.name || feature.properties?.name_en;
                      } else {
                        // If it's Taiwan but handled above, this branch shouldn't be reached, 
                        // but just in case, ensure we don't clear the hover if we are hovering China components
                        if (hoveredCountryId !== 'CHN') {
                           setHoveredCountryId(null);
                        }
                      }
                   }
                   setHoveredProvinceId(null);
                }
              }
            } else {
              setHoveredProvinceId(feature.properties?.adcode || null);
              label = feature.properties?.name;
            }
            
            setHoveredLabel(label || null);
          } else {
            setHoveredProvinceId(null);
            setHoveredCityId(null);
            setHoveredCountryId(null);
            setHoveredSubregionId(null);
            setHoveredLabel(null);
          }
        }}
        onMouseLeave={() => {
          setHoveredProvinceId(null);
          setHoveredCityId(null);
          setHoveredCountryId(null);
          setHoveredSubregionId(null);
          setHoveredLabel(null);
        }}
        cursor={isAddingTrace ? 'crosshair' : (hoveredProvinceId || hoveredCityId || hoveredCountryId || hoveredSubregionId ? 'pointer' : 'grab')}
      >
        {/* Render HTML Markers for Traces */}
        {groupedTraces.map((group) => {
          const mainTrace = group[0]; // Use the first trace for position and base styling
          return (
            <Marker
              key={`group-${mainTrace.coordinates[0]}-${mainTrace.coordinates[1]}`}
              longitude={mainTrace.coordinates[0]}
              latitude={mainTrace.coordinates[1]}
              anchor="center"
              onClick={(e) => {
                // If adding trace mode is active, don't open history and let map handle click
                if (isAddingTrace) return;
                
                e.originalEvent.stopPropagation();
                // Open history panel filtered to this location
                setHistoryFilterLocation({
                  lng: mainTrace.coordinates[0],
                  lat: mainTrace.coordinates[1],
                  name: mainTrace.locationName
                });
                setIsHistoryOpen(true);
              }}
            >
              <div className="relative group cursor-pointer">
                <div 
                  className={`trace-marker mode-${mainTrace.mode}`}
                  style={{ 
                    '--marker-color': USER_CONFIGS[mainTrace.userId as keyof typeof USER_CONFIGS]?.color || USER_CONFIGS['me'].color 
                  } as React.CSSProperties}
                />
                {group.length > 1 && (
                  <div className="absolute -top-2 -right-2 bg-white text-black text-[10px] font-bold w-4 h-4 rounded-full flex items-center justify-center border border-black z-10">
                    {group.length}
                  </div>
                )}
                {/* Hover label for marker */}
                <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 px-2 py-1 bg-black/80 backdrop-blur-sm text-white text-[10px] whitespace-nowrap rounded border border-white/20 opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none">
                  {mainTrace.locationName} ({group.length})
                </div>
              </div>
            </Marker>
          );
        })}

        {/* L1: World Countries Layer (Shown in world view AND as background in China view) */}
        {worldGeoJSON && (activeView === 'world' || activeView === 'china' || activeView === 'province') && (
          <Source id="world-countries" type="geojson" data={worldGeoJSON}>
            <Layer 
              id="world-fills" 
              type="fill" 
              paint={{
                'fill-color': '#ffffff',
                'fill-opacity': [
                  'case',
                  // Hover fill opacity: 0.05
                  ['==', ['coalesce', ['get', 'id'], ['get', 'name']], hoveredCountryId || ''],
                  0.05,
                  // Default fill opacity: 0
                  0
                ]
              }} 
            />
            <Layer 
              id="world-borders" 
              type="line" 
              paint={{
                'line-color': '#ffffff',
                // Default line width: 0.8
                'line-width': 0.8,
                'line-opacity': [
                  'case',
                  // Hide incorrect China border from world map completely
                  ['==', ['coalesce', ['get', 'id'], ['get', 'name']], 'CHN'],
                  0,
                  // Default line opacity: 0.08
                  0.08
                ]
              }} 
            />
            <Layer
              id="world-hover"
              type="line"
              paint={{
                'line-color': '#ffffff',
                // Hover line width: 1.2
                'line-width': 1.2,
                'line-opacity': [
                  'case',
                  // Only highlight world countries if we are NOT hovering China (CHN)
                  // Hover line opacity: 0.4
                  [
                    'all',
                    ['!=', hoveredCountryId || '', 'CHN'],
                    ['==', ['coalesce', ['get', 'id'], ['get', 'name']], hoveredCountryId || '']
                  ],
                  0.4,
                  0
                ]
              }}
            />
          </Source>
        )}

        {/* L1.5: China Overlay for World View (Correct Borders & Political Compliance) */}
        {chinaGeoJSON && activeView === 'world' && (
          <Source id="china-overlay" type="geojson" data={chinaGeoJSON}>
            {/* Mask to hide underlying incorrect borders from world map */}
            <Layer
              id="china-overlay-mask"
              type="fill"
              paint={{
                'fill-color': '#09090b', // Match map background to hide underlying India borders
                'fill-opacity': 1
              }}
            />
            {/* Visible Fill - Highlights all of China when hovered */}
            <Layer
              id="china-overlay-fill"
              type="fill"
              paint={{
                'fill-color': '#ffffff',
                // Hover fill opacity: 0.05, Default fill opacity: 0
                'fill-opacity': hoveredCountryId === 'CHN' ? 0.05 : 0
              }}
            />
            {/* Borders for China Overlay (Including Ten-Dash Line) */}
            {/* The ten-dash line is part of china.json, but it's a LineString/MultiPolygon with no fill area.
                To make it visible even when not hovered, we need to ensure the border layer shows it,
                or we render it separately. Let's just let china-boundary-line handle the borders, 
                but wait, the union operation might have stripped out the standalone line segments!
                Let's add a specific layer just for the dashed line from the original chinaGeoJSON. */}
            <Layer
              id="china-overlay-dash-lines"
              type="line"
              filter={['==', ['get', 'adchar'], 'JD']}
              paint={{
                'line-color': '#ffffff',
                // Make the ten-dash line respect the hover state just like the outer boundary
                'line-width': hoveredCountryId === 'CHN' ? 1.2 : 0.8,
                'line-opacity': [
                  'case',
                  ['==', hoveredCountryId || '', 'CHN'],
                  0.4,
                  // When not hovered, do not highlight the dash line (match other borders)
                  // Wait, user said: "在没有悬浮在中国上时，这段海岸线不需要高亮"
                  // I will set it to 0.08 to match other default unhovered borders
                  0.08
                ]
              }}
            />
          </Source>
        )}
        
        {/* L1.5b: China Outer Boundary Hover (World View) */}
        {chinaBoundaryGeoJSON && activeView === 'world' && (
          <Source id="china-boundary" type="geojson" data={chinaBoundaryGeoJSON}>
            {/* Outer Border (Always visible, matches world borders) */}
            <Layer
              id="china-boundary-line"
              type="line"
              paint={{
                'line-color': '#ffffff',
                // Default line width: 0.8
                'line-width': 0.8,
                // Default line opacity: 0.08
                'line-opacity': 0.08
              }}
            />
            {/* Hover Highlight for China Outer Boundary */}
            <Layer
              id="china-boundary-hover"
              type="line"
              paint={{
                'line-color': '#ffffff',
                // Hover line width: 1.2
                'line-width': 1.2,
                // Hover line opacity: 0.4
                'line-opacity': hoveredCountryId === 'CHN' ? 0.4 : 0
              }}
            />
          </Source>
        )}

        {/* Nine-Dash Line (South China Sea) */}
        {/* We no longer render a separate nine-dash line layer because the china.json data already includes it (id: 100000_JD)
        {nineDashLineGeoJSON && (activeView === 'world' || activeView === 'china') && (
           <Source id="nine-dash-line" type="geojson" data={nineDashLineGeoJSON}>
             <Layer
               id="nine-dash-line-layer"
               type="line"
               paint={{
                 'line-color': '#ffffff',
                 'line-width': 1.5,
                 'line-opacity': 0.6
               }}
             />
           </Source>
        )}
        */}

        {/* L2: Sub-regions for other countries (e.g., US States) */}
        {activeCountryGeoJSON && activeView === 'world' && activeCountryId && (
          <Source id="country-subregions" type="geojson" data={activeCountryGeoJSON}>
            <Layer 
              id="subregion-fills" 
              type="fill" 
              paint={{
                'fill-color': '#ffffff',
                'fill-opacity': [
                  'case',
                  ['boolean', ['feature-state', 'hover'], false],
                  0.05,
                  0
                ]
              }} 
            />
            <Layer 
              id="subregion-borders" 
              type="line" 
              paint={{
                'line-color': '#ffffff',
                'line-width': 0.8,
                'line-opacity': 0.08,
                'line-dasharray': [1, 1]
              }} 
            />
            <Layer
              id="subregion-hover"
              type="line"
              paint={{
                'line-color': '#ffffff',
                'line-width': 1.2,
                'line-opacity': [
                  'case',
                  // Ensure hoveredSubregionId is a string before comparison, or fallback to empty string
                  ['==', ['coalesce', ['get', 'id'], ['get', 'name'], ['get', 'iso_3166_2']], hoveredSubregionId || ''],
                  0.4,
                  0
                ]
              }}
            />
          </Source>
        )}

        {/* L2: China Provinces Layer (Hidden when a province is active to show cities instead) */}
        {chinaGeoJSON && activeView === 'china' && (
          <Source id="china-provinces" type="geojson" data={chinaGeoJSON}>
            {/* Mask to hide underlying incorrect borders in China view too */}
            <Layer
              id="china-province-mask"
              type="fill"
              paint={{
                'fill-color': '#09090b',
                'fill-opacity': 1
              }}
            />
            <Layer 
              id="province-fills" 
              type="fill" 
              paint={{
                'fill-color': '#ffffff',
                'fill-opacity': [
                  'case',
                  ['boolean', ['feature-state', 'hover'], false],
                  0.05,
                  0
                ]
              }} 
            />
            <Layer 
              id="province-borders" 
              type="line" 
              paint={{
                'line-color': '#ffffff',
                'line-width': 0.8,
                'line-opacity': 0.08
              }} 
            />
            {/* The ten-dash line is already drawn by the province-borders layer above
                since it is part of the chinaGeoJSON FeatureCollection. 
                But to maintain the correct hover styling without it always being bright,
                we should ensure its default opacity is low.
                Wait, province-borders draws it with 0.08 opacity. That's perfect.
                We don't need an explicit layer for it here unless we want it to highlight independently.
                I will remove the explicit layer so it just behaves like any other border. */}
            <Layer
              id="province-hover"
              type="line"
              paint={{
                'line-color': '#ffffff',
                'line-width': 1.2,
                'line-opacity': [
                  'case',
                  ['==', ['get', 'adcode'], hoveredProvinceId],
                  0.4,
                  0
                ]
              }}
            />
          </Source>
        )}

        {/* L3: City level layer (Shown only when a province is active) */}
        {activeProvinceGeoJSON && activeView === 'province' && (
          <Source id="province-cities" type="geojson" data={activeProvinceGeoJSON}>
            <Layer 
              id="city-fills" 
              type="fill" 
              paint={{
                'fill-color': '#ffffff',
                'fill-opacity': [
                  'case',
                  ['boolean', ['feature-state', 'hover'], false],
                  0.05,
                  0 // even lower opacity for cities to keep it clean
                ]
              }} 
            />
            <Layer 
              id="city-borders" 
              type="line" 
              paint={{
                'line-color': '#ffffff',
                'line-width': 0.8,
                'line-opacity': 0.08,
                'line-dasharray': [2, 2] // Dashed lines for city borders to distinguish from province borders
              }} 
            />
            <Layer
              id="city-hover"
              type="line"
              paint={{
                'line-color': '#ffffff',
                'line-width': 1.2,
                'line-opacity': [
                  'case',
                  ['==', ['get', 'adcode'], hoveredCityId],
                  0.4,
                  0
                ]
              }}
            />
          </Source>
        )}

        <NavigationControl position="bottom-right" />
      </Map>

      {/* Layer Toggle Controls */}
      <div className="absolute top-8 left-8 z-10 flex gap-2">
        <div className="bg-black/40 backdrop-blur-md rounded-lg border border-white/10 p-1 flex flex-col gap-1">
          <button
            onClick={() => setActiveUserLayer('all')}
            className={`px-3 py-1.5 rounded-md text-xs font-medium transition-all ${
              activeUserLayer === 'all' 
                ? 'bg-white/20 text-white' 
                : 'text-white/50 hover:text-white hover:bg-white/10'
            }`}
          >
            ALL LAYERS
          </button>
          <div className="h-px w-full bg-white/10 my-0.5" />
          <button
            onClick={() => setActiveUserLayer('me')}
            className={`px-3 py-1.5 rounded-md text-xs font-medium transition-all flex items-center gap-2 ${
              activeUserLayer === 'me' 
                ? 'bg-yellow-500/20 text-yellow-300 border border-yellow-500/30' 
                : 'text-white/50 hover:text-yellow-200 hover:bg-white/10'
            }`}
          >
            <div className="w-2 h-2 rounded-full bg-yellow-400 shadow-[0_0_5px_rgba(250,204,21,0.8)]" />
            MY TRACES
          </button>
          <button
            onClick={() => setActiveUserLayer('partner')}
            className={`px-3 py-1.5 rounded-md text-xs font-medium transition-all flex items-center gap-2 ${
              activeUserLayer === 'partner' 
                ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/30' 
                : 'text-white/50 hover:text-cyan-200 hover:bg-white/10'
            }`}
          >
            <div className="w-2 h-2 rounded-full bg-cyan-400 shadow-[0_0_5px_rgba(34,211,238,0.8)]" />
            PARTNER
          </button>
        </div>
      </div>

      {/* Floating Action Button for Adding Traces & History */}
      <div className="absolute top-8 right-8 z-10 flex gap-3">
        <button
          onClick={() => {
            setHistoryFilterLocation(null);
            setIsHistoryOpen(true);
          }}
          className="px-4 py-3 rounded-full text-sm font-medium tracking-widest transition-all duration-300 flex items-center gap-2 border bg-black/40 text-white border-white/20 backdrop-blur-md hover:bg-white/10 hover:border-white/40"
        >
          <List className="w-4 h-4" />
          HISTORY
        </button>
        <button
          onClick={() => setIsAddingTrace(!isAddingTrace)}
          className={`px-6 py-3 rounded-full text-sm font-medium tracking-widest transition-all duration-300 flex items-center gap-2 border ${
            isAddingTrace
              ? 'bg-white text-black border-white shadow-[0_0_20px_rgba(255,255,255,0.4)]'
              : 'bg-black/40 text-white border-white/20 backdrop-blur-md hover:bg-white/10 hover:border-white/40'
          }`}
        >
          <div className={`w-2 h-2 rounded-full ${isAddingTrace ? 'bg-black animate-pulse' : 'bg-white shadow-[0_0_8px_rgba(255,255,255,0.8)]'}`} />
          {isAddingTrace ? 'SELECT LOCATION' : 'ADD TRACE'}
        </button>
      </div>

      {/* Memory Box Drawer */}
      <MemoryBox 
        isOpen={isMemoryBoxOpen}
        onClose={() => {
          setIsMemoryBoxOpen(false);
          setSelectedLocation(null);
          setEditingTrace(null);
        }}
        selectedLocation={selectedLocation}
        initialData={editingTrace}
        onSaveTrace={(traceData) => {
          // Determine user ID based on active layer or default to 'me'
          // In a real app, this would come from auth context
          const userId = editingTrace ? editingTrace.userId : (activeUserLayer === 'partner' ? 'partner' : 'me');
          
          const newTrace: Trace = {
            ...traceData,
            userId: userId
          };
          
          if (editingTrace) {
            setTraces(prev => prev.map(t => t.id === newTrace.id ? newTrace : t));
            console.log("Trace updated:", newTrace);
          } else {
            setTraces(prev => [...prev, newTrace]);
            console.log("New trace added:", newTrace);
          }
        }}
      />

      {/* History Panel */}
      <HistoryPanel
        isOpen={isHistoryOpen}
        onClose={() => {
          setIsHistoryOpen(false);
          setHistoryFilterLocation(null);
        }}
        traces={traces}
        filterLocation={historyFilterLocation}
        onEdit={(trace) => {
          setEditingTrace(trace);
          setIsMemoryBoxOpen(true);
        }}
        onDelete={(id) => {
          setTraces(prev => prev.filter(t => t.id !== id));
        }}
        onAddAtLocation={(lng, lat, name) => {
          setSelectedLocation({ lng, lat, name });
          setEditingTrace(null);
          setIsMemoryBoxOpen(true);
        }}
        onLocate={(lng, lat) => {
          mapRef.current?.flyTo({ center: [lng, lat], zoom: 6, duration: 1500 });
        }}
      />

      {/* Hover Tooltip - Follows Cursor */}
      {cursorPosition && (hoveredLabel || isAddingTrace) && (
        <div 
          className={`fixed z-50 pointer-events-none px-3 py-1.5 backdrop-blur-md border rounded-lg text-xs font-medium tracking-wide shadow-[0_4px_12px_rgba(0,0,0,0.5)] transform -translate-x-1/2 -translate-y-full mt-[-15px] flex items-center gap-2 ${
            isAddingTrace 
              ? 'bg-white/90 text-black border-white/50' 
              : 'bg-black/60 text-white border-white/20'
          }`}
          style={{ 
            left: cursorPosition.x, 
            top: cursorPosition.y,
            transition: 'transform 0.05s linear' // Very subtle smoothing, mostly instant
          }}
        >
          {isAddingTrace && <div className="w-2 h-2 rounded-full bg-black animate-pulse" />}
          {isAddingTrace ? (hoveredLabel ? `Add Trace in ${hoveredLabel}` : 'Click to add trace') : hoveredLabel}
        </div>
      )}

      {/* Floating Viewport Toggle Controls */}
      <div className="absolute bottom-8 left-1/2 -translate-x-1/2 z-10 flex gap-2 p-1.5 bg-black/40 backdrop-blur-md rounded-full border border-white/10">
        <button
          onClick={() => handleViewChange('world')}
          className={`px-6 py-2 rounded-full text-sm font-medium transition-all duration-300 ease-out ${
            activeView === 'world' 
              ? 'bg-white/90 text-black shadow-[0_0_15px_rgba(255,255,255,0.3)]' 
              : 'text-white/60 hover:text-white hover:bg-white/10'
          }`}
        >
          World
        </button>
        <button
          onClick={() => handleViewChange('china')}
          className={`px-6 py-2 rounded-full text-sm font-medium transition-all duration-300 ease-out ${
            activeView === 'china' || activeView === 'province'
              ? 'bg-white/90 text-black shadow-[0_0_15px_rgba(255,255,255,0.3)]' 
              : 'text-white/60 hover:text-white hover:bg-white/10'
          }`}
        >
          China
        </button>
      </div>
    </div>
  );
}
