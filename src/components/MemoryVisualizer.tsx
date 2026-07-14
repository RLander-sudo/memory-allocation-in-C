/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef, useState } from 'react';
import { MemoryCell } from '../types';
import { motion, AnimatePresence } from 'motion/react';
import { AlertTriangle, HelpCircle, Check, Database, Layers } from 'lucide-react';

interface MemoryVisualizerProps {
  stack: MemoryCell[];
  heap: MemoryCell[];
  highlightedAddresses: string[];
}

export const MemoryVisualizer: React.FC<MemoryVisualizerProps> = ({
  stack,
  heap,
  highlightedAddresses,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [arrows, setArrows] = useState<Array<{
    fromAddr: string;
    toAddr: string;
    isDangling: boolean;
    isNull: boolean;
    color: string;
    path: string;
  }>>([]);

  // Recalculate arrow coordinates based on cell positions in DOM
  const recalculateArrows = () => {
    if (!containerRef.current) return;

    const newArrows: typeof arrows = [];
    const allCells = [...stack, ...heap];

    // Find cells that are pointers
    for (const cell of stack) {
      if (cell.isPointer && cell.value) {
        const valStr = String(cell.value);

        const fromEl = containerRef.current.querySelector(`[data-cell-addr="${cell.address}"]`);
        
        if (!fromEl) continue;

        const isNull = valStr === '0x0' || valStr === 'NULL';
        const targetCell = allCells.find(c => c.address === valStr);
        const isDangling = !isNull && (!targetCell || (targetCell.segment === 'heap' && !targetCell.isAllocated));

        if (isNull) {
          // No arrow for null, we draw visual indicator directly inside the cell
          continue;
        }

        let toEl = null;
        if (targetCell) {
          toEl = containerRef.current.querySelector(`[data-cell-addr="${targetCell.address}"]`);
        }

        const fromRect = fromEl.getBoundingClientRect();
        const containerRect = containerRef.current.getBoundingClientRect();

        // Start point is center-right of the pointer cell
        const startX = (fromRect.left + fromRect.width) - containerRect.left;
        const startY = (fromRect.top + fromRect.height / 2) - containerRect.top;

        if (toEl) {
          const toRect = toEl.getBoundingClientRect();
          // End point is center-left of target cell if stack-to-heap,
          // or center-top/bottom if in same column
          const isFromStack = cell.segment === 'stack';
          const isToStack = targetCell.segment === 'stack';

          let endX = toRect.left - containerRect.left;
          let endY = (toRect.top + toRect.height / 2) - containerRect.top;

          // Adjust entry points for cleaner look
          if (isFromStack && isToStack) {
            // Stack-to-stack pointer (e.g. double pointers)
            // Loop from right out to right in a curve
            endX = (toRect.left + toRect.width) - containerRect.left;
            endY = (toRect.top + toRect.height / 2) - containerRect.top;
          } else if (!isFromStack && !isToStack) {
            // Heap-to-heap pointer (rare, but supported)
            endX = toRect.left - containerRect.left;
            endY = (toRect.top + toRect.height / 2) - containerRect.top;
          }

          // Calculate a nice smooth Bezier curve path
          let path = '';
          if (isFromStack && isToStack) {
            // Curve out to the right for stack-to-stack
            const controlOffset = Math.abs(startY - endY) * 0.4 + 40;
            const controlX = Math.max(startX, endX) + controlOffset;
            path = `M ${startX} ${startY} C ${controlX} ${startY}, ${controlX} ${endY}, ${endX} ${endY}`;
          } else {
            // S-curve from Stack (left column) to Heap (right column)
            const controlX1 = startX + (endX - startX) * 0.5;
            const controlY1 = startY;
            const controlX2 = startX + (endX - startX) * 0.5;
            const controlY2 = endY;
            path = `M ${startX} ${startY} C ${controlX1} ${controlY1}, ${controlX2} ${controlY2}, ${endX} ${endY}`;
          }

          // Select color
          let color = '#06b6d4'; // teal for normal pointers
          if (cell.type.includes('**')) {
            color = '#a855f7'; // purple for double pointers
          }

          newArrows.push({
            fromAddr: cell.address,
            toAddr: targetCell.address,
            isDangling: false,
            isNull: false,
            color,
            path,
          });
        } else if (isDangling) {
          // Dangling pointer! Draw arrow pointing to nothingness / a warning node
          const endX = startX + 50;
          const endY = startY + 25;
          const path = `M ${startX} ${startY} Q ${startX + 30} ${startY}, ${endX} ${endY}`;
          
          newArrows.push({
            fromAddr: cell.address,
            toAddr: 'dangling',
            isDangling: true,
            isNull: false,
            color: '#ef4444', // red warning
            path,
          });
        }
      }
    }
    setArrows(newArrows);
  };

  useEffect(() => {
    // Run after DOM has updated and whenever dependencies change
    const timeoutId = setTimeout(recalculateArrows, 100);
    
    window.addEventListener('resize', recalculateArrows);
    return () => {
      clearTimeout(timeoutId);
      window.removeEventListener('resize', recalculateArrows);
    };
  }, [stack, heap]);

  return (
    <div className="relative w-full h-full bg-slate-900/35 backdrop-blur-md border border-white/[0.05] rounded-3xl p-6 flex flex-col overflow-hidden shadow-2xl hover:border-purple-500/15 transition-all duration-300">
      {/* Header section with legend */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/[0.04] pb-4 mb-6" id="viz-header">
        <div className="flex items-center gap-2">
          <div className="p-2 bg-indigo-500/10 rounded-xl text-indigo-400">
            <Database className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-display font-semibold text-slate-200">Memory Visualizer</h3>
            <p className="text-xs text-slate-400 font-sans">Live architecture & pointer arrows</p>
          </div>
        </div>

        {/* Legend */}
        <div className="flex flex-wrap items-center gap-4 text-[11px] font-sans text-slate-400 bg-slate-950/40 px-3.5 py-2 rounded-xl border border-white/[0.03]">
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded bg-indigo-500 block"></span>
            <span>Stack Frame</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded bg-emerald-500 block"></span>
            <span>Heap Segment</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-3.5 h-0.5 bg-cyan-400 inline-block relative -top-0.5"></span>
            <span>Pointer</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-3.5 h-0.5 bg-purple-400 inline-block relative -top-0.5"></span>
            <span>Double Pointer</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-3.5 h-0.5 border-t border-dashed border-red-500 inline-block relative -top-0.5"></span>
            <span>Dangling Warning</span>
          </div>
        </div>
      </div>

      {/* Main Grid: Stack on Left, Heap on Right */}
      <div ref={containerRef} className="relative flex-1 grid grid-cols-1 md:grid-cols-2 gap-8 md:gap-12 min-h-[400px]">
        {/* SVG overlay layer for pointer arrows */}
        <svg className="absolute inset-0 pointer-events-none w-full h-full z-10">
          <defs>
            {/* Standard pointer marker */}
            <marker id="arrow-teal" viewBox="0 0 10 10" refX="6" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
              <path d="M 0 1 L 10 5 L 0 9 z" fill="#06b6d4" />
            </marker>
            {/* Double pointer marker */}
            <marker id="arrow-purple" viewBox="0 0 10 10" refX="6" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
              <path d="M 0 1 L 10 5 L 0 9 z" fill="#a855f7" />
            </marker>
            {/* Dangling pointer marker */}
            <marker id="arrow-red" viewBox="0 0 10 10" refX="6" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
              <path d="M 0 1 L 10 5 L 0 9 z" fill="#ef4444" />
            </marker>
          </defs>

          {/* Render lines */}
          {arrows.map((arrow, idx) => (
            <motion.path
              key={`${arrow.fromAddr}-${arrow.toAddr}-${idx}`}
              d={arrow.path}
              fill="none"
              stroke={arrow.color}
              strokeWidth={2.5}
              strokeDasharray={arrow.isDangling ? '4,4' : 'none'}
              markerEnd={
                arrow.isDangling 
                  ? 'url(#arrow-red)' 
                  : arrow.color === '#a855f7' 
                    ? 'url(#arrow-purple)' 
                    : 'url(#arrow-teal)'
              }
              initial={{ pathLength: 0, opacity: 0 }}
              animate={{ pathLength: 1, opacity: 1 }}
              transition={{ duration: 0.35, ease: 'easeOut' }}
            />
          ))}
        </svg>

        {/* --- STACK SECTION --- */}
        <div className="flex flex-col border border-indigo-500/[0.08] bg-indigo-500/[0.01] rounded-2xl p-4 overflow-y-auto max-h-[500px]">
          <div className="flex items-center justify-between mb-4 border-b border-indigo-500/[0.08] pb-2">
            <span className="flex items-center gap-1.5 text-indigo-400 font-display font-semibold text-sm">
              <Layers className="w-4 h-4" />
              Stack Frame <span className="text-xs font-normal text-indigo-400/60 font-mono">(grows downward)</span>
            </span>
            <span className="text-xs text-indigo-400/70 font-mono">Scope: main()</span>
          </div>

          <div className="flex flex-col-reverse gap-3">
            <AnimatePresence initial={false}>
              {stack.length === 0 ? (
                <div className="text-center py-12 text-slate-500 text-xs font-sans italic">
                  Stack is empty. Run execution to allocate variables.
                </div>
              ) : (
                stack.map((cell) => {
                  const isHighlighted = cell.highlighted || highlightedAddresses.includes(cell.address);
                  const isNullVal = cell.value === '0x0' || cell.value === 'NULL';

                  return (
                    <motion.div
                      key={cell.id}
                      data-cell-addr={cell.address}
                      initial={{ opacity: 0, y: 10, scale: 0.98 }}
                      animate={{ 
                        opacity: 1, 
                        y: 0, 
                        scale: 1,
                        borderColor: isHighlighted ? 'rgba(99, 102, 241, 0.45)' : 'rgba(255, 255, 255, 0.03)',
                        boxShadow: isHighlighted ? '0 0 12px rgba(99, 102, 241, 0.15)' : 'none'
                      }}
                      exit={{ opacity: 0, scale: 0.95 }}
                      transition={{ duration: 0.25 }}
                      className={`relative flex items-center justify-between border bg-slate-950/45 p-4 rounded-xl group`}
                      id={cell.id}
                    >
                      {/* Address Tag */}
                      <span className="absolute -top-2 left-3 bg-indigo-950/80 text-indigo-300 text-[10px] font-mono px-2 py-0.5 rounded-md border border-indigo-500/30 backdrop-blur-sm shadow-sm">
                        {cell.address}
                      </span>

                      {/* Left: Metadata */}
                      <div className="flex flex-col gap-0.5 pt-1.5">
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono text-xs font-bold text-slate-200">{cell.name}</span>
                          <span className="text-[10px] text-slate-400 font-sans px-1.5 py-0.2 bg-slate-900 border border-white/[0.04] rounded-md">
                            {cell.type}
                          </span>
                        </div>
                        <span className="text-[10px] text-slate-500 font-mono">{cell.size} Byte{cell.size > 1 ? 's' : ''}</span>
                      </div>

                      {/* Right: Value Container */}
                      <div className="flex items-center gap-3">
                        <div className="flex flex-col items-end">
                          <div className={`font-mono text-sm px-2.5 py-1 rounded-md text-right border ${
                            cell.isPointer 
                              ? isNullVal
                                ? 'bg-slate-900/60 border-white/[0.06] text-slate-400'
                                : cell.pointsToAddress === 'dangling'
                                  ? 'bg-red-950/30 border-red-800/40 text-red-400'
                                  : 'bg-cyan-950/30 border-cyan-500/20 text-cyan-400'
                              : 'bg-indigo-950/20 border-indigo-500/20 text-indigo-300'
                          }`}>
                            {cell.displayValue}
                          </div>

                          {/* Pointer helper notes */}
                          {cell.isPointer && (
                            <span className="text-[10px] text-slate-400 mt-1 font-sans">
                              {isNullVal 
                                ? 'Points to NULL' 
                                : cell.pointsToAddress === 'dangling' 
                                  ? 'Dangling pointer!' 
                                  : `Points to stack variable`}
                            </span>
                          )}
                        </div>

                        {/* Warnings indicators */}
                        {cell.isPointer && cell.pointsToAddress === 'dangling' && (
                          <div className="text-red-500 animate-pulse">
                            <AlertTriangle className="w-5 h-5" />
                          </div>
                        )}
                      </div>
                    </motion.div>
                  );
                })
              )}
            </AnimatePresence>
          </div>
        </div>

        {/* --- HEAP SECTION --- */}
        <div className="flex flex-col border border-emerald-500/[0.08] bg-emerald-500/[0.01] rounded-2xl p-4 overflow-y-auto max-h-[500px]">
          <div className="flex items-center justify-between mb-4 border-b border-emerald-500/[0.08] pb-2">
            <span className="flex items-center gap-1.5 text-emerald-400 font-display font-semibold text-sm">
              <Database className="w-4 h-4" />
              Heap Memory <span className="text-xs font-normal text-emerald-400/60 font-mono">(allocated dynamically)</span>
            </span>
            <span className="text-xs text-emerald-400/70 font-mono">Durable Storage</span>
          </div>

          <div className="flex flex-col gap-3">
            <AnimatePresence initial={false}>
              {heap.length === 0 ? (
                <div className="text-center py-12 text-slate-500 text-xs font-sans italic flex flex-col items-center justify-center gap-2">
                  <span>Heap is empty.</span>
                  <span className="text-[10px] text-slate-400 font-normal max-w-[200px]">Call malloc(), calloc(), or realloc() to allocate blocks here!</span>
                </div>
              ) : (
                heap.map((cell) => {
                  const isHighlighted = cell.highlighted || highlightedAddresses.includes(cell.address);
                  const isAllocated = cell.isAllocated;

                  return (
                    <motion.div
                      key={cell.id}
                      data-cell-addr={cell.address}
                      initial={{ opacity: 0, scale: 0.98 }}
                      animate={{ 
                        opacity: isAllocated ? 1 : 0.45, 
                        scale: 1,
                        borderColor: isHighlighted 
                          ? 'rgba(16, 185, 129, 0.5)' 
                          : isAllocated 
                            ? 'rgba(255, 255, 255, 0.03)' 
                            : 'rgba(239, 68, 68, 0.25)',
                        backgroundColor: isAllocated ? 'rgba(10, 22, 23, 0.4)' : 'rgba(20, 12, 12, 0.4)',
                        boxShadow: isHighlighted ? '0 0 12px rgba(16, 185, 129, 0.15)' : 'none'
                      }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 0.25 }}
                      className={`relative flex items-center justify-between border p-4 rounded-xl group`}
                      id={cell.id}
                    >
                      {/* Address Tag */}
                      <span className={`absolute -top-2 left-3 text-[10px] font-mono px-2 py-0.5 rounded-md border backdrop-blur-sm shadow-sm ${
                        isAllocated 
                          ? 'bg-emerald-950/80 text-emerald-300 border-emerald-500/30' 
                          : 'bg-red-950/60 text-red-300 border-red-500/30'
                      }`}>
                        {cell.address}
                      </span>

                      {/* Left: Metadata */}
                      <div className="flex flex-col gap-0.5 pt-1.5">
                        <div className="flex items-center gap-1.5">
                          <span className={`font-mono text-xs font-bold ${isAllocated ? 'text-slate-200' : 'text-slate-500 line-through'}`}>
                            {cell.name}
                          </span>
                          <span className="text-[10px] text-slate-400 font-sans px-1.5 py-0.2 bg-slate-900 border border-white/[0.04] rounded-md">
                            {cell.type}
                          </span>
                        </div>
                        <span className="text-[10px] text-slate-500 font-mono">4 Bytes cell block</span>
                      </div>

                      {/* Right: Value Container */}
                      <div className="flex items-center gap-2">
                        {isAllocated ? (
                          <div className="font-mono text-sm px-2.5 py-1 rounded-md text-right border bg-emerald-950/20 border-emerald-500/20 text-emerald-300">
                            {cell.displayValue}
                          </div>
                        ) : (
                          <div className="flex items-center gap-1.5 bg-red-950/20 px-2.5 py-1.5 rounded-md border border-red-500/20 text-red-400 font-mono text-xs">
                            <AlertTriangle className="w-3.5 h-3.5" />
                            <span>Freed</span>
                          </div>
                        )}
                      </div>
                    </motion.div>
                  );
                })
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>
    </div>
  );
};
