import React, { useState, useEffect } from 'react';
import { Search, Loader2 } from 'lucide-react';
import { DeepDiveReport, NCDItem } from '../types';
import { generateDeepDiveReport } from '../services/geminiService';
import { MemoView } from './MemoView';

interface DeepDiveTabProps {
  initialContext?: NCDItem | string;
}

export const DeepDiveTab: React.FC<DeepDiveTabProps> = ({ initialContext }) => {
  const initialName = typeof initialContext === 'object' ? initialContext.issuerName : (initialContext || '');
  const [query, setQuery] = useState(initialName);
  const [report, setReport] = useState<DeepDiveReport | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (initialContext) {
      handleSearch(initialContext);
    }
  }, [initialContext]);

  const handleSearch = async (target: string | NCDItem = query) => {
    // If target is string, ensure it's not empty
    if (typeof target === 'string' && !target.trim()) return;
    
    setLoading(true);
    setError(null);
    setReport(null);

    try {
      // Pass the full object if available, otherwise just the string
      const result = await generateDeepDiveReport(target);
      if (result) {
        setReport(result);
      } else {
        setError("Could not generate report. Please check the issuer name or try again.");
      }
    } catch (e) {
      setError("An error occurred during deep dive generation.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto space-y-8">
      {/* Search Header */}
      <div className="bg-white p-8 rounded-2xl shadow-sm border border-slate-200 text-center space-y-4">
        <h2 className="text-2xl font-bold text-slate-800">Deep Dive Investment Analyser</h2>
        <p className="text-slate-500 max-w-2xl mx-auto">
          Generate an institutional-grade investment memo for any Indian corporate issuer. 
          The agent scans live financials, credit ratings, and market liquidity to provide an ALM-focused verdict.
        </p>
        
        <div className="max-w-xl mx-auto relative mt-6">
          <input 
            type="text" 
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleSearch(query)}
            placeholder="Enter Issuer Name (e.g. Tata Capital, HDFC Bank, REC)"
            className="w-full pl-12 pr-4 py-4 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-nbhi-500 shadow-sm text-lg"
          />
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={24} />
          <button 
            onClick={() => handleSearch(query)}
            disabled={loading || !query.trim()}
            className="absolute right-2 top-2 bottom-2 bg-nbhi-600 text-white px-6 rounded-lg font-medium hover:bg-nbhi-700 disabled:opacity-50 transition-colors"
          >
            {loading ? <Loader2 className="animate-spin" /> : 'Analyze'}
          </button>
        </div>
      </div>

      {/* Content Area */}
      {loading && (
        <div className="bg-white p-12 rounded-2xl shadow-sm border border-slate-200 text-center">
           <div className="flex flex-col items-center gap-4">
             <div className="w-16 h-16 border-4 border-nbhi-100 border-t-nbhi-600 rounded-full animate-spin"></div>
             <div>
               <h3 className="text-lg font-semibold text-slate-800">Generating Investment Memo...</h3>
               <p className="text-slate-500 text-sm mt-2">Reading Annual Reports • Analyzing Financials • Checking Credit Ratings</p>
             </div>
           </div>
        </div>
      )}

      {error && (
        <div className="bg-red-50 p-6 rounded-xl border border-red-100 text-center text-red-600">
           <p className="font-medium">{error}</p>
        </div>
      )}

      {!loading && !report && !error && !initialContext && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
           {['Bajaj Finance', 'HDFC Bank', 'Power Finance Corp'].map(name => (
             <button 
               key={name}
               onClick={() => { setQuery(name); handleSearch(name); }}
               className="p-6 bg-white rounded-xl border border-slate-200 hover:border-nbhi-400 hover:shadow-md transition-all text-left group"
             >
                <span className="text-xs font-bold text-slate-400 uppercase">Quick Analyze</span>
                <h4 className="text-lg font-bold text-slate-800 mt-1 group-hover:text-nbhi-600">{name}</h4>
             </button>
           ))}
        </div>
      )}

      {report && <MemoView report={report} />}
    </div>
  );
};