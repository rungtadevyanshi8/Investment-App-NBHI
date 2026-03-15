import React from 'react';
import { AppTab } from '../types';
import { MessageSquare, BarChart3, FileText, Activity } from 'lucide-react';

interface LayoutProps {
  activeTab: AppTab;
  onTabChange: (tab: AppTab) => void;
  children: React.ReactNode;
}

export const Layout: React.FC<LayoutProps> = ({ activeTab, onTabChange, children }) => {
  return (
    <div className="flex h-screen bg-slate-50 text-slate-900 overflow-hidden">
      {/* Sidebar */}
      <aside className="w-64 bg-nbhi-900 text-white flex flex-col shadow-xl z-20">
        <div className="p-6 border-b border-nbhi-800">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-white/10 rounded-lg">
              <Activity className="w-6 h-6 text-cyan-400" />
            </div>
            <div>
              <h1 className="font-bold text-lg leading-tight">NBHI Investment</h1>
              <p className="text-xs text-nbhi-200 font-medium">Pro Suite</p>
            </div>
          </div>
        </div>

        <nav className="flex-1 p-4 space-y-2">
          <NavButton 
            active={activeTab === AppTab.MARKET} 
            onClick={() => onTabChange(AppTab.MARKET)} 
            icon={<BarChart3 size={20} />} 
            label="Market Explorer" 
          />
          <NavButton 
            active={activeTab === AppTab.DEEP_DIVE} 
            onClick={() => onTabChange(AppTab.DEEP_DIVE)} 
            icon={<FileText size={20} />} 
            label="Deep Dive Analyser" 
          />
          <NavButton 
            active={activeTab === AppTab.CHAT} 
            onClick={() => onTabChange(AppTab.CHAT)} 
            icon={<MessageSquare size={20} />} 
            label="Chat Assistant" 
          />
        </nav>

        <div className="p-4 border-t border-nbhi-800">
          <div className="text-xs text-nbhi-300">
            <p className="font-semibold">Niva Bupa Health Insurance</p>
            <p>Investment Relations</p>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col min-w-0 overflow-hidden relative">
        <header className="h-16 bg-white border-b border-slate-200 flex items-center justify-between px-8 shadow-sm z-10">
          <h2 className="text-xl font-semibold text-slate-800 capitalize">
            {activeTab.replace('-', ' ')}
          </h2>
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2 text-sm text-slate-500 bg-slate-100 px-3 py-1.5 rounded-full">
              <span className="w-2 h-2 rounded-full bg-green-500 animate-pulse"></span>
              Live Data Connection Active
            </div>
          </div>
        </header>
        <div className="flex-1 overflow-auto bg-slate-50 p-6 relative">
          {children}
        </div>
      </main>
    </div>
  );
};

const NavButton: React.FC<{ active: boolean; onClick: () => void; icon: React.ReactNode; label: string }> = ({ active, onClick, icon, label }) => (
  <button
    onClick={onClick}
    className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg transition-all duration-200 ${
      active 
        ? 'bg-nbhi-600 text-white shadow-md' 
        : 'text-nbhi-100 hover:bg-nbhi-800 hover:text-white'
    }`}
  >
    {icon}
    <span className="font-medium text-sm">{label}</span>
  </button>
);