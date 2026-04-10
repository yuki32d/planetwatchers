import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Flame, Wind, Layers, Snowflake, Mountain, AlertTriangle, ExternalLink, RefreshCw, ChevronDown, ChevronUp, Activity } from 'lucide-react';
import { CATEGORY_META, computeEventStats } from '../services/eonetService';

// ── Category icon map ────────────────────────────────────────────────────────
const CATEGORY_ICONS = {
  wildfires:    <Flame    className="w-4 h-4" />,
  volcanoes:    <Mountain className="w-4 h-4" />,
  severeStorms: <Wind     className="w-4 h-4" />,
  seaLakeIce:   <Snowflake className="w-4 h-4" />,
  default:      <AlertTriangle className="w-4 h-4" />,
};

function CategoryIcon({ id }) {
  return CATEGORY_ICONS[id] ?? CATEGORY_ICONS.default;
}

// ── Single event row ─────────────────────────────────────────────────────────
function EventRow({ event, onSelect }) {
  const meta = CATEGORY_META[event.categoryId] ?? CATEGORY_META.default;
  const timeAgo = getTimeAgo(event.lastUpdated);

  return (
    <motion.div
      layout
      initial={{ opacity: 0, x: -10 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0 }}
      onClick={() => onSelect(event)}
      className="flex items-start gap-3 p-3 rounded-xl cursor-pointer transition-all hover:bg-white/10 border border-transparent hover:border-white/10 group"
    >
      {/* Category dot */}
      <div
        className="mt-0.5 flex-shrink-0 w-7 h-7 rounded-full flex items-center justify-center"
        style={{ background: `${meta.color}20`, border: `1px solid ${meta.color}60`, color: meta.color }}
      >
        <CategoryIcon id={event.categoryId} />
      </div>

      {/* Text */}
      <div className="flex-1 min-w-0">
        <p className="text-xs font-semibold text-white truncate group-hover:text-blue-300 transition-colors leading-tight">
          {event.title}
        </p>
        <div className="flex items-center gap-2 mt-1">
          {event.magnitude && (
            <span className="text-[10px] font-mono" style={{ color: meta.color }}>
              {Number(event.magnitude).toLocaleString()} {event.magnitudeUnit}
            </span>
          )}
          <span className="text-[10px] text-gray-500">· {timeAgo}</span>
        </div>
      </div>

      <ExternalLink className="w-3 h-3 text-gray-600 group-hover:text-blue-400 flex-shrink-0 mt-1 transition-colors" />
    </motion.div>
  );
}

// ── Category filter pill ─────────────────────────────────────────────────────
function FilterPill({ id, label, count, active, onClick, color }) {
  return (
    <button
      onClick={onClick}
      className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[10px] font-bold uppercase tracking-widest transition-all cursor-pointer"
      style={{
        background: active ? `${color}25` : 'rgba(255,255,255,0.05)',
        border: `1px solid ${active ? color : 'rgba(255,255,255,0.1)'}`,
        color: active ? color : 'rgba(255,255,255,0.45)',
      }}
    >
      <CategoryIcon id={id} />
      {label}
      <span
        className="ml-1 rounded-full px-1.5 py-0.5 text-[9px] font-mono"
        style={{ background: active ? color : 'rgba(255,255,255,0.1)', color: active ? '#000' : 'inherit' }}
      >
        {count}
      </span>
    </button>
  );
}

// ── Main Panel ───────────────────────────────────────────────────────────────
export default function EONETPanel({ events = [], isLoading, lastUpdated, onRefresh, onEventSelect }) {
  const [activeFilter, setActiveFilter] = useState('all');
  const [expanded, setExpanded] = useState(true);
  const [showCount, setShowCount] = useState(20);

  const stats = computeEventStats(events);

  const filtered = activeFilter === 'all'
    ? events
    : events.filter(ev => ev.categoryId === activeFilter);

  const visible = filtered.slice(0, showCount);
  const hasMore = filtered.length > showCount;

  const categories = Object.entries(stats.byCategory).sort((a, b) => b[1] - a[1]);

  return (
    <div className="flex flex-col gap-3">

      {/* ── Header ── */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Activity className="w-4 h-4 text-orange-400" />
          <span className="text-xs font-black uppercase tracking-widest text-white">NASA EONET Live</span>
          {/* Live pulse indicator */}
          <span className="relative flex h-2 w-2">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75" />
            <span className="relative inline-flex rounded-full h-2 w-2 bg-green-500" />
          </span>
        </div>
        <div className="flex items-center gap-2">
          {lastUpdated && (
            <span className="text-[9px] font-mono text-gray-500">
              {getTimeAgo(lastUpdated)}
            </span>
          )}
          <button
            onClick={onRefresh}
            disabled={isLoading}
            className="p-1.5 rounded-lg hover:bg-white/10 transition cursor-pointer"
            title="Refresh EONET data"
          >
            <RefreshCw className={`w-3 h-3 text-gray-400 hover:text-white transition-colors ${isLoading ? 'animate-spin' : ''}`} />
          </button>
          <button onClick={() => setExpanded(e => !e)} className="p-1.5 rounded-lg hover:bg-white/10 transition cursor-pointer">
            {expanded
              ? <ChevronUp className="w-3 h-3 text-gray-400" />
              : <ChevronDown className="w-3 h-3 text-gray-400" />}
          </button>
        </div>
      </div>

      <AnimatePresence initial={false}>
        {expanded && (
          <motion.div
            key="panel-body"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.3, ease: 'easeInOut' }}
            style={{ overflow: 'hidden' }}
          >
            {/* ── Summary chips ── */}
            <div className="grid grid-cols-2 gap-2 mb-3">
              <div className="bg-white/5 rounded-xl p-3 border border-white/10 flex flex-col">
                <span className="text-[10px] text-gray-400 uppercase tracking-widest">Total Active</span>
                <span className="text-xl font-mono font-bold text-white">{stats.total.toLocaleString()}</span>
              </div>
              {stats.largestFire && (
                <div className="bg-orange-500/10 rounded-xl p-3 border border-orange-500/20 flex flex-col overflow-hidden">
                  <span className="text-[10px] text-orange-300 uppercase tracking-widest">Largest Fire</span>
                  <span className="text-lg font-mono font-bold text-orange-400">
                    {Number(stats.largestFire.magnitude).toLocaleString()}
                  </span>
                  <span className="text-[10px] text-orange-300/60 truncate">{stats.largestFire.magnitudeUnit}</span>
                </div>
              )}
            </div>

            {/* ── Category filter pills ── */}
            <div className="flex flex-wrap gap-1.5 mb-3">
              <FilterPill
                id="all" label="All" count={events.length} active={activeFilter === 'all'}
                onClick={() => { setActiveFilter('all'); setShowCount(20); }}
                color="#94a3b8"
              />
              {categories.map(([catId, count]) => {
                const meta = CATEGORY_META[catId] ?? CATEGORY_META.default;
                return (
                  <FilterPill
                    key={catId} id={catId} label={meta.label} count={count}
                    active={activeFilter === catId}
                    onClick={() => { setActiveFilter(catId); setShowCount(20); }}
                    color={meta.color}
                  />
                );
              })}
            </div>

            {/* ── Event list ── */}
            {isLoading && events.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-8 gap-3 text-gray-500">
                <RefreshCw className="w-5 h-5 animate-spin" />
                <span className="text-xs font-mono">Fetching live events…</span>
              </div>
            ) : visible.length === 0 ? (
              <div className="text-center py-6 text-xs text-gray-500 font-mono">No events found</div>
            ) : (
              <div className="flex flex-col gap-0.5 max-h-72 overflow-y-auto pr-1 scrollbar-thin">
                <AnimatePresence>
                  {visible.map(ev => (
                    <EventRow key={ev.id} event={ev} onSelect={onEventSelect} />
                  ))}
                </AnimatePresence>
                {hasMore && (
                  <button
                    onClick={() => setShowCount(c => c + 20)}
                    className="mt-2 w-full py-2 text-[10px] font-mono text-gray-400 hover:text-white uppercase tracking-widest rounded-lg hover:bg-white/5 transition cursor-pointer"
                  >
                    + {filtered.length - showCount} more events
                  </button>
                )}
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// ── Utility ──────────────────────────────────────────────────────────────────
function getTimeAgo(isoString) {
  if (!isoString) return '';
  const diff = Date.now() - new Date(isoString).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}
