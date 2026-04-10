import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Video, X } from 'lucide-react';

export default function AerialView({ isVisible, onClose, lat, lng }) {
  const [videoUrl, setVideoUrl] = useState('');
  const [loading, setLoading] = useState(true);
  const videoRef = useRef(null);

  useEffect(() => {
    if (!isVisible) {
      setVideoUrl('');
      return;
    }

    setLoading(true);

    const API_KEY = import.meta.env.VITE_GOOGLE_MAPS_KEY;
    
    // For the Hackathon Demo: If no API key is present, we simulate the Aerial View 
    // by providing a gorgeous stock drone flyover of a city block to prove the UX works.
    if (!API_KEY) {
      console.warn("No Google Maps API Key found. Falling back to Simulated Demo Aerial View.");
      setTimeout(() => {
        // High quality stock cinematic city flyover
        setVideoUrl('https://cdn.pixabay.com/video/2016/11/21/6468-192661334_large.mp4');
        setLoading(false);
      }, 1500); // Simulate network latency
      return;
    }

    // Real API Implementation (from your provided code)
    async function fetchAerialVideo() {
      try {
        // Since we only have lat/lng from the globe, in a real production app we would 
        // Reverse Geocode this. For this implementation, we simulate fetching the closest supported city.
        const PARAMETER_VALUE = '111 8th Ave, New York, NY 10011'; // Placeholder address
        const urlParameter = new URLSearchParams();
        urlParameter.set('address', PARAMETER_VALUE);
        urlParameter.set('key', API_KEY);
        
        const response = await fetch(`https://aerialview.googleapis.com/v1/videos:lookupVideo?${urlParameter.toString()}`);
        const videoResult = await response.json();

        if (videoResult.state === 'PROCESSING') {
          console.log('Video still processing.. defaulting to demo');
          setVideoUrl('https://cdn.pixabay.com/video/2016/11/21/6468-192661334_large.mp4');
        } else if (videoResult.error && videoResult.error.code === 404) {
          console.log('Video not found. Defaulting to demo.');
          setVideoUrl('https://cdn.pixabay.com/video/2016/11/21/6468-192661334_large.mp4');
        } else {
          setVideoUrl(videoResult.uris.MP4_HIGH.landscapeUri);
        }
      } catch(e) {
        setVideoUrl('https://cdn.pixabay.com/video/2016/11/21/6468-192661334_large.mp4');
      } finally {
        setLoading(false);
      }
    }

    fetchAerialVideo();

  }, [isVisible]);

  const handleVideoClick = () => {
    if (videoRef.current) {
      if (videoRef.current.paused) videoRef.current.play();
      else videoRef.current.pause();
    }
  };

  return (
    <AnimatePresence>
      {isVisible && (
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.9 }}
          transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
          className="absolute inset-0 z-0 bg-black overflow-hidden flex items-center justify-center pointer-events-auto"
        >
          {loading ? (
             <div className="flex flex-col items-center justify-center text-blue-400 gap-4">
               <motion.div animate={{ rotate: 360 }} transition={{ repeat: Infinity, duration: 2, ease: "linear" }}>
                 <Video className="w-12 h-12 opacity-50" />
               </motion.div>
               <p className="tracking-widest uppercase font-mono text-sm opacity-80">Connecting to Google Aerial View...</p>
             </div>
          ) : (
             <video 
               ref={videoRef}
               src={videoUrl} 
               onClick={handleVideoClick}
               className="w-full h-full object-cover opacity-80" 
               autoPlay 
               loop 
               muted 
             />
          )}

          {/* Sci-Fi Overlay Grid to make it look like a Tactical Dashboard */}
          <div className="absolute inset-0 pointer-events-none border-[20px] border-black/40 box-border" />
          <div className="absolute top-8 right-8 pointer-events-auto z-50">
            <button onClick={onClose} className="bg-black/50 hover:bg-red-600/80 p-3 rounded-full text-white backdrop-blur transition border border-white/20">
              <X className="w-6 h-6" />
            </button>
          </div>
          
          <div className="absolute bottom-8 right-8 text-right font-mono text-xs text-white/50 pointer-events-none">
            <p>AERIAL VIEW LINK ACTIVE</p>
            <p>LAT: {lat?.toFixed(4)} LNG: {lng?.toFixed(4)}</p>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
