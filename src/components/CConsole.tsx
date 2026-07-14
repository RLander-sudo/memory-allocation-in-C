/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { Terminal, AlertCircle, Sparkles, CheckCircle2 } from 'lucide-react';

interface CConsoleProps {
  stdout: string[];
  error: string | null;
  statusMessage: string;
}

export const CConsole: React.FC<CConsoleProps> = ({
  stdout,
  error,
  statusMessage,
}) => {
  return (
    <div className="w-full bg-slate-900/35 backdrop-blur-md border border-white/[0.05] rounded-3xl overflow-hidden flex flex-col h-full min-h-[220px] shadow-2xl hover:border-emerald-500/15 transition-all duration-300" id="c-console">
      {/* Console Title Bar */}
      <div className="bg-slate-950/40 px-5 py-3 border-b border-white/[0.04] flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="flex gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-red-500/80"></span>
            <span className="w-2.5 h-2.5 rounded-full bg-yellow-500/80"></span>
            <span className="w-2.5 h-2.5 rounded-full bg-green-500/80"></span>
          </div>
          <span className="text-[10px] text-slate-500 font-mono tracking-widest uppercase ml-2">Console & Output Status</span>
        </div>
        <div className="flex items-center gap-1.5 text-[10px] text-slate-400 font-mono bg-slate-950/40 px-2.5 py-0.5 rounded-lg border border-white/[0.03]">
          <Terminal className="w-3.5 h-3.5 text-cyan-400" />
          <span>STDOUT</span>
        </div>
      </div>

      {/* Main Console Body */}
      <div className="flex-1 p-4 flex flex-col gap-3 font-mono text-xs overflow-y-auto min-h-[140px] bg-slate-950/45">
        
        {/* Step Status message / Explanation */}
        <div className="p-3.5 rounded-xl border bg-indigo-500/[0.03] border-indigo-500/10 flex items-start gap-2.5">
          <div className="text-indigo-400 mt-0.5">
            <Sparkles className="w-4 h-4" />
          </div>
          <div className="flex-1 flex flex-col gap-0.5">
            <span className="text-[10px] text-indigo-400 font-bold uppercase tracking-wider">Debugger Trace</span>
            <p className="text-slate-300 leading-relaxed font-sans text-xs">{statusMessage || "Execution starting..."}</p>
          </div>
        </div>

        {/* Stdout Console screen */}
        <div className="flex-1 flex flex-col gap-1.5 bg-[#040813]/60 border border-white/[0.03] rounded-xl p-4 min-h-[90px] text-slate-300">
          <span className="text-[9px] text-slate-600 uppercase font-mono tracking-wider border-b border-white/[0.04] pb-1.5 mb-1.5 block">Standard Output Feed</span>
          
          {stdout.length === 0 ? (
            <div className="text-slate-600 italic text-[11px] font-mono py-1">
              [No program prints. Run code lines containing printf() to see outputs here.]
            </div>
          ) : (
            <div className="flex flex-col gap-1 text-[13px] leading-relaxed select-text">
              {stdout.map((line, idx) => (
                <div key={idx} className="whitespace-pre-wrap font-mono text-emerald-400">
                  <span className="text-slate-600 select-none mr-2">&gt;</span>
                  {line}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Runtime Errors or Success logs */}
        {error ? (
          <div className="p-3 rounded-lg border bg-red-950/20 border-red-900/30 text-red-400 flex items-start gap-2.5 animate-pulse">
            <AlertCircle className="w-4 h-4 mt-0.5 flex-shrink-0" />
            <div className="flex flex-col gap-0.5">
              <span className="font-bold text-[10px] uppercase tracking-wider text-red-400">Runtime Crash Detected</span>
              <p className="text-[11px] leading-relaxed">{error}</p>
            </div>
          </div>
        ) : (
          stdout.length > 0 && (
            <div className="p-2.5 rounded-lg border bg-emerald-950/10 border-emerald-900/20 text-emerald-400 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-500" />
              <span className="text-[10px] uppercase tracking-wider font-bold">Process complete with exit code 0</span>
            </div>
          )
        )}
      </div>
    </div>
  );
};
