/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { Play, Pause, RotateCcw, ChevronRight, ChevronLeft, Edit2, Check, Sparkles, AlertTriangle } from 'lucide-react';

interface CodeSimulatorProps {
  code: string;
  currentLineIndex: number;
  totalLines: number;
  onLineChange: (lineIdx: number) => void;
  onCodeChange: (newCode: string) => void;
  compilerError: string | null;
}

export const CodeSimulator: React.FC<CodeSimulatorProps> = ({
  code,
  currentLineIndex,
  totalLines,
  onLineChange,
  onCodeChange,
  compilerError,
}) => {
  const [isEditing, setIsEditing] = useState(false);
  const [editValue, setEditValue] = useState(code);
  const [isPlaying, setIsPlaying] = useState(false);

  // Sync edit value when template code changes
  useEffect(() => {
    setEditValue(code);
  }, [code]);

  // Handle Play/Pause Auto stepper
  useEffect(() => {
    let timer: NodeJS.Timeout;
    if (isPlaying) {
      timer = setInterval(() => {
        if (currentLineIndex < totalLines - 1) {
          onLineChange(currentLineIndex + 1);
        } else {
          setIsPlaying(false);
        }
      }, 1800);
    }
    return () => clearInterval(timer);
  }, [isPlaying, currentLineIndex, totalLines, onLineChange]);

  const handleApply = () => {
    onCodeChange(editValue);
    setIsEditing(false);
    setIsPlaying(false);
  };

  const codeLines = code.split('\n');

  return (
    <div className="w-full bg-slate-900/35 backdrop-blur-md border border-white/[0.05] rounded-3xl overflow-hidden flex flex-col h-full shadow-2xl hover:border-cyan-500/15 transition-all duration-300" id="code-simulator">
      {/* Simulator Toolbar */}
      <div className="bg-slate-950/40 px-5 py-3.5 border-b border-white/[0.04] flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1.5">
          <div className="w-2.5 h-2.5 rounded-full bg-cyan-400 shadow-[0_0_8px_rgba(34,211,238,0.5)] animate-pulse"></div>
          <span className="font-display font-semibold text-slate-200 text-sm">Interactive Visual Debugger</span>
        </div>

        {/* Toolbar Controls */}
        <div className="flex items-center gap-2">
          {/* Debug controls (disabled in edit mode) */}
          {!isEditing && (
            <>
              <button
                onClick={() => onLineChange(Math.max(0, currentLineIndex - 1))}
                disabled={currentLineIndex === 0}
                className="p-1.5 rounded-xl bg-slate-950/55 border border-white/[0.03] hover:border-white/[0.08] hover:bg-slate-900 disabled:opacity-30 text-slate-300 hover:text-white transition-all cursor-pointer"
                title="Previous Line (Back)"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>

              <button
                onClick={() => setIsPlaying(!isPlaying)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold font-display tracking-wide transition-all cursor-pointer ${
                  isPlaying 
                    ? 'bg-amber-500/10 border border-amber-500/30 text-amber-400 hover:bg-amber-500/20' 
                    : 'bg-emerald-500/10 border border-emerald-500/25 text-emerald-400 hover:bg-emerald-500/20 shadow-sm'
                }`}
                title={isPlaying ? "Pause execution" : "Auto-step through code"}
              >
                {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                <span>{isPlaying ? 'Pause' : 'Auto Step'}</span>
              </button>

              <button
                onClick={() => onLineChange(Math.min(totalLines - 1, currentLineIndex + 1))}
                disabled={currentLineIndex >= totalLines - 1}
                className="px-3 py-1.5 rounded-xl bg-cyan-500/10 hover:bg-cyan-500/20 border border-cyan-500/35 disabled:opacity-30 text-cyan-400 hover:text-cyan-300 transition-all font-semibold font-display flex items-center gap-1 cursor-pointer"
                title="Next Line (Step Over)"
              >
                <span className="text-xs">Next</span>
                <ChevronRight className="w-4 h-4" />
              </button>

              <button
                onClick={() => {
                  onLineChange(0);
                  setIsPlaying(false);
                }}
                className="p-1.5 rounded-xl bg-slate-950/55 border border-white/[0.03] hover:border-white/[0.08] text-slate-400 hover:text-white transition-all cursor-pointer"
                title="Reset Simulation"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
            </>
          )}

          {/* Toggle between Edit and Simulation */}
          {isEditing ? (
            <div className="flex items-center gap-1.5">
              <button
                onClick={handleApply}
                className="flex items-center gap-1 px-3 py-1.5 bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-slate-950 font-bold text-xs rounded-xl transition-all cursor-pointer shadow-md shadow-emerald-500/10"
              >
                <Check className="w-3.5 h-3.5" />
                <span>Apply Code</span>
              </button>
              <button
                onClick={() => {
                  setEditValue(code);
                  setIsEditing(false);
                }}
                className="px-3 py-1.5 bg-slate-900/60 hover:bg-slate-800/60 text-slate-400 text-xs rounded-xl border border-white/[0.03] transition-all cursor-pointer"
              >
                Cancel
              </button>
            </div>
          ) : (
            <button
              onClick={() => {
                setIsEditing(true);
                setIsPlaying(false);
              }}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-950/55 hover:bg-slate-900 border border-white/[0.03] hover:border-white/[0.08] text-slate-300 hover:text-white text-xs rounded-xl transition-all cursor-pointer"
              title="Edit C code manually"
            >
              <Edit2 className="w-3.5 h-3.5" />
              <span>Modify Code</span>
            </button>
          )}
        </div>
      </div>

      {/* Editor & Viewer Frame */}
      <div className="flex-1 min-h-[300px] flex flex-col relative bg-slate-950/60 font-mono text-[13px] leading-relaxed">
        {isEditing ? (
          <div className="flex-1 flex flex-col h-full">
            <textarea
              value={editValue}
              onChange={(e) => setEditValue(e.target.value)}
              className="flex-1 w-full h-full p-4 bg-[#040813] text-emerald-400 font-mono focus:outline-none resize-none leading-relaxed border-none rounded-b-2xl min-h-[350px]"
              placeholder="// Write simple C declarations, pointers, mallocs and printf..."
              spellCheck="false"
            />
            <div className="p-3 bg-slate-950 border-t border-slate-900 flex items-center justify-between text-[11px] text-slate-500 rounded-b-2xl font-sans">
              <span className="flex items-center gap-1">
                <Sparkles className="w-3.5 h-3.5 text-yellow-500" />
                Interpreter supports: int, pointers, malloc, free, realloc, and printf.
              </span>
            </div>
          </div>
        ) : (
          <div className="flex-1 p-4 overflow-y-auto max-h-[450px]">
            {codeLines.map((line, idx) => {
              const isActive = idx === currentLineIndex;
              const isComment = line.trim().startsWith('//');

              return (
                <div
                  key={idx}
                  className={`flex items-start group select-none transition-all py-0.5 ${
                    isActive 
                      ? 'bg-cyan-500/10 text-cyan-200 border-l-4 border-cyan-400 -ml-4 pl-3' 
                      : 'text-slate-300 hover:text-slate-100'
                  }`}
                >
                  {/* Line Number */}
                  <span className={`w-8 text-right pr-4 font-mono select-none text-[11px] ${
                    isActive ? 'text-cyan-400 font-bold' : 'text-slate-600'
                  }`}>
                    {idx + 1}
                  </span>

                  {/* Line content */}
                  <span className={`flex-1 whitespace-pre font-mono ${
                    isComment ? 'text-slate-500 italic' : ''
                  }`}>
                    {line || ' '}
                  </span>

                  {/* Marker symbol for current statement */}
                  {isActive && (
                    <span className="text-[10px] text-cyan-400 font-bold font-sans bg-cyan-950/40 px-1.5 py-0.2 rounded border border-cyan-500/20 animate-pulse">
                      Active IP
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* Dynamic Syntax or Compiler Errors in C code */}
        {compilerError && (
          <div className="absolute bottom-0 left-0 right-0 p-3 bg-red-950/90 border-t border-red-900/50 text-red-300 flex items-start gap-2 text-[11px] backdrop-blur-sm">
            <AlertTriangle className="w-4 h-4 text-red-500 mt-0.5 flex-shrink-0" />
            <div>
              <span className="font-bold">C Compiler Alert:</span>
              <p className="mt-0.5">{compilerError}</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
