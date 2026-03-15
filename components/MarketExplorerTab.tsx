import React, { useEffect, useState } from 'react';
import { fetchMarketData } from '../services/geminiService';
import { NCDItem } from '../types';
import { Search, Filter, ArrowRight, Loader2, AlertCircle, CalendarClock, Coins, FileCheck, Banknote, CalendarDays } from 'lucide-react';

interface MarketExplorerTabProps {
  onDeepDive: (item: NCDItem) => void;
}

export const MarketExplorerTab: React.FC<MarketExplorerTabProps> = ({ onDeepDive }) => {
  const [data, setData] = useState<NCDItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filterRating, setFilterRating] = useState('All');
  const [filterStatus, setFilterStatus] = useState('All');

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    setLoading(true);
    setError(null);
    try {
      const items = await fetchMarketData();
      setData(items);
      if (items.length === 0) setError("No NCDs found matching the strict criteria.");
    } catch (e) {
      setError("Failed to load market data. Please try again later.");
    } finally {
      setLoading(false);
    }
  };

  const filteredData = data.filter(item => {
    const ratingMatch = filterRating === 'All' || (item.rating && String(item.rating).includes(filterRating));
    const statusMatch = filterStatus === 'All' || item.status === filterStatus;
    return ratingMatch && statusMatch;
  });

  const getVerdictColor = (verdict: string) => {
    switch (verdict) {
      case 'Buy': return 'bg-green-100 text-green-700 border-green-200';
      case 'Sell': return 'bg-red-100 text-red-700 border-red-200';
      default: return 'bg-yellow-100 text-yellow-700 border-yellow-200';
    }
  };

  const getSuitabilityColor = (suitability: string) => {
    switch (suitability) {
      case 'High': return 'text-green-600';
      case 'Medium': return 'text-yellow-600';
      default: return 'text-red-600';
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'Live': return 'bg-emerald-50 text-emerald-600 border-emerald-100';
      case 'Upcoming': return 'bg-purple-50 text-purple-600 border-purple-100';
      case 'Secondary Market': return 'bg-blue-50 text-blue-600 border-blue-100';
      default: return 'bg-slate-50 text-slate-600 border-slate-100';
    }
  };

  return (
    <div className="space-y-6">
      {/* Controls */}
      <div className="bg-white p-4 rounded-xl shadow-sm border border-slate-200 flex flex-wrap gap-4 items-center justify-between">
        <div className="flex items-center gap-3">
            <h3 className="font-semibold text-slate-700">Live Market Scan</h3>
            <span className="text-xs px-2 py-1 bg-blue-50 text-blue-600 rounded-md border border-blue-100">
                Sources: IndiaBonds, NSE Debt, GoldenPi, Jiraaf
            </span>
        </div>
        <div className="flex items-center gap-3 flex-wrap">
            <div className="flex items-center gap-2 text-sm text-slate-600">
                <Filter size={16} />
                <span>Filters:</span>
            </div>
            <select 
                value={filterRating}
                onChange={(e) => setFilterRating(e.target.value)}
                className="bg-slate-50 border border-slate-200 rounded-lg px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-nbhi-500"
            >
                <option value="All">All Ratings</option>
                <option value="AAA">AAA Only</option>
                <option value="AA+">AA+ Only</option>
            </select>
            <select 
                value={filterStatus}
                onChange={(e) => setFilterStatus(e.target.value)}
                className="bg-slate-50 border border-slate-200 rounded-lg px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-nbhi-500"
            >
                <option value="All">All Status</option>
                <option value="Live">Live Issues</option>
                <option value="Upcoming">Upcoming</option>
                <option value="Secondary Market">Secondary Market</option>
            </select>
            <button 
                onClick={loadData}
                className="text-sm text-nbhi-600 hover:text-nbhi-800 font-medium px-3 py-1.5 hover:bg-nbhi-50 rounded-lg transition-colors"
            >
                Refresh Data
            </button>
        </div>
      </div>

      {/* Table */}
      {loading ? (
        <div className="flex flex-col items-center justify-center h-96 text-slate-400 bg-white rounded-xl border border-slate-100 shadow-sm">
            <Loader2 className="w-10 h-10 animate-spin mb-4 text-nbhi-500" />
            <p className="font-medium">Scanning Indian Debt Markets...</p>
            <p className="text-xs text-slate-400 mt-2">Fetching 10+ top rated NCDs from public & secondary markets</p>
        </div>
      ) : error ? (
        <div className="flex flex-col items-center justify-center h-96 text-red-500 bg-red-50 rounded-xl border border-red-100">
            <AlertCircle className="w-10 h-10 mb-2" />
            <p>{error}</p>
        </div>
      ) : (
        <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
            <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-slate-200">
                    <thead className="bg-slate-50">
                        <tr>
                            <th className="px-6 py-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wider">Issuer Name</th>
                            <th className="px-6 py-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wider">Coupon Rate %</th>
                            <th className="px-6 py-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wider">Rating</th>
                            <th className="px-6 py-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wider">Issuance Date</th>
                            <th className="px-6 py-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wider">Maturity Date</th>
                            <th className="px-6 py-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wider">ALM Fit</th>
                            <th className="px-6 py-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wider">Verdict</th>
                            <th className="px-6 py-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wider">Action</th>
                        </tr>
                    </thead>
                    <tbody className="bg-white divide-y divide-slate-200">
                        {filteredData.map((item, idx) => (
                            <tr key={idx} className="hover:bg-slate-50 transition-colors">
                                {/* Column 1: Issuer & ISIN */}
                                <td className="px-6 py-4">
                                    <div className="flex flex-col gap-1">
                                        <span className="font-bold text-slate-800 text-sm">{item.issuerName}</span>
                                        {item.isin ? (
                                           <span className="text-[10px] bg-slate-100 text-slate-500 px-1.5 py-0.5 rounded font-mono w-fit">
                                             {item.isin}
                                           </span>
                                        ) : (
                                           <span className="text-[10px] text-red-300">ISIN Unavailable</span>
                                        )}
                                        <span className={`mt-1 w-fit px-2 py-0.5 rounded text-[10px] font-bold uppercase border ${getStatusBadge(item.status)}`}>
                                            {item.status}
                                        </span>
                                    </div>
                                </td>
                                
                                {/* Column 2: Coupon */}
                                <td className="px-6 py-4">
                                    <span className="text-sm font-bold text-slate-800">{item.coupon}</span>
                                </td>

                                {/* Column 3: Rating */}
                                <td className="px-6 py-4">
                                    <span className="px-2 py-1 bg-white text-slate-700 text-xs font-bold rounded border border-slate-300 shadow-sm">
                                        {item.rating}
                                    </span>
                                </td>

                                {/* Column 4: Issuance Date */}
                                <td className="px-6 py-4">
                                    <div className="flex items-center gap-1.5 text-slate-600">
                                        <CalendarDays size={14} className="text-slate-400" />
                                        <span className="text-sm font-medium">{item.issuanceDate}</span>
                                    </div>
                                </td>

                                {/* Column 5: Maturity Date */}
                                <td className="px-6 py-4">
                                    <div className="flex items-center gap-1.5 text-slate-600">
                                        <CalendarClock size={14} className="text-nbhi-500" />
                                        <span className="text-sm font-medium">{item.maturityDate || item.tenure}</span>
                                    </div>
                                </td>

                                {/* Column 6: ALM Fit */}
                                <td className="px-6 py-4">
                                    <div className="flex flex-col">
                                        <div className={`flex items-center gap-1.5 font-medium text-sm ${getSuitabilityColor(item.suitability)}`}>
                                            <div className={`w-2 h-2 rounded-full bg-current`} />
                                            {item.suitability}
                                        </div>
                                        <span className="text-xs text-slate-400 mt-1 max-w-[150px] leading-tight line-clamp-2" title={item.reasoning}>
                                            {item.reasoning}
                                        </span>
                                    </div>
                                </td>

                                {/* Column 7: Verdict */}
                                <td className="px-6 py-4">
                                    <span className={`px-3 py-1 text-xs font-bold rounded-full border ${getVerdictColor(item.verdict || '')}`}>
                                        {item.verdict?.toUpperCase() || 'N/A'}
                                    </span>
                                </td>

                                {/* Column 8: Action */}
                                <td className="px-6 py-4 whitespace-nowrap">
                                    <button 
                                        onClick={() => onDeepDive(item)}
                                        className="flex items-center gap-2 bg-nbhi-50 text-nbhi-700 hover:bg-nbhi-100 px-3 py-2 rounded-lg font-medium text-sm transition-colors border border-nbhi-200"
                                    >
                                        Deep Dive <ArrowRight size={14} />
                                    </button>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
            <div className="px-6 py-3 bg-slate-50 border-t border-slate-200 text-xs text-slate-500 flex justify-between">
                <span>Showing {filteredData.length} instruments</span>
                <span className="flex items-center gap-1"><FileCheck size={12}/> Verified with Live Search</span>
            </div>
        </div>
      )}
    </div>
  );
};