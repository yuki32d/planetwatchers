import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { AlertOctagon, X, Zap } from 'lucide-react';

export default function AlertBanner({ isVisible, onClose, location, riskType, detail }) {
  return (
    <AnimatePresence>
      {isVisible && (
        <motion.div
          initial={{ y: -100, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: -100, opacity: 0 }}
          className="absolute top-6 left-1/2 transform -translate-x-1/2 z-50 w-full max-w-2xl"
        >
          <div className="bg-red-500/90 backdrop-blur-md border-b-4 border-red-700 text-white rounded-lg shadow-2xl overflow-hidden flex items-stretch">
            
            <div className="bg-red-600 px-4 flex items-center justify-center">
              <motion.div
                animate={{ scale: [1, 1.2, 1] }}
                transition={{ repeat: Infinity, duration: 1.5 }}
              >
                <AlertOctagon className="w-8 h-8 text-white" />
              </motion.div>
            </div>
            
            <div className="p-4 flex-1">
              <h3 className="font-black tracking-widest text-lg uppercase flex items-center gap-2">
                EARLY WARNING BROADCAST
              </h3>
              <p className="text-white/90 font-medium mt-1">
                Critical {riskType} threshold passed near <span className="font-bold underline">{location}</span>. Local authorities have been notified automatically.
              </p>
              {detail && (
                <p className="text-white/60 text-sm font-mono mt-1">{detail}</p>
              )}
            </div>
            
            <button 
              onClick={onClose}
              className="px-4 hover:bg-white/10 transition-colors flex items-center justify-center cursor-pointer"
            >
              <X className="w-6 h-6" />
            </button>

          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
