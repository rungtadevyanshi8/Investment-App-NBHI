import React, { useState } from 'react';
import { Layout } from './components/Layout';
import { ChatTab } from './components/ChatTab';
import { MarketExplorerTab } from './components/MarketExplorerTab';
import { DeepDiveTab } from './components/DeepDiveTab';
import { AppTab, ChatMessage, NCDItem } from './types';

function App() {
  const [activeTab, setActiveTab] = useState<AppTab>(AppTab.MARKET);
  const [selectedContext, setSelectedContext] = useState<NCDItem | string | undefined>(undefined);
  
  // Lifted state to persist chat history
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([
    {
      id: '1',
      role: 'model',
      text: "Hello. I am the NBHI Investment Pro Assistant. I can help you discover NCDs, screen for ALM suitability, or initiate deep dive memos. \n\nTry asking: 'Show me top AA+ corporate NCDs available now'.",
      timestamp: Date.now()
    }
  ]);

  const handleDeepDiveRequest = (context: NCDItem | string) => {
    setSelectedContext(context);
    setActiveTab(AppTab.DEEP_DIVE);
  };

  const renderContent = () => {
    switch (activeTab) {
      case AppTab.MARKET:
        return <MarketExplorerTab onDeepDive={handleDeepDiveRequest} />;
      case AppTab.DEEP_DIVE:
        // Key ensures component resets if context changes
        const contextKey = typeof selectedContext === 'object' ? selectedContext.isin : (selectedContext || 'default');
        return <DeepDiveTab key={contextKey} initialContext={selectedContext} />;
      case AppTab.CHAT:
      default:
        return (
          <ChatTab 
            messages={chatMessages} 
            setMessages={setChatMessages} 
            onAnalyzeIssuer={handleDeepDiveRequest} 
          />
        );
    }
  };

  return (
    <Layout activeTab={activeTab} onTabChange={setActiveTab}>
      {renderContent()}
    </Layout>
  );
}

export default App;