
import React, { useState, useEffect, useRef } from 'react';
import WelcomeScreen from './components/WelcomeScreen';
import ConversationView from './components/ConversationView';
import { useLiveConversation } from './hooks/useLiveConversation';
import type { ConnectionState } from './types';

export default function App(): React.ReactElement {
  const [view, setView] = useState<'welcome' | 'conversation'>('welcome');
  const { 
    startSession, 
    closeSession, 
    connectionState, 
    guruState, 
    transcripts,
    kundaliVisible,
    setKundaliVisible,
    sendTextMessage,
    kundaliDetails,
    isGeneratingKundali,
    kundaliImageUrl,
  } = useLiveConversation();
  const audioRef = useRef<HTMLAudioElement>(null);

  useEffect(() => {
    if (connectionState === 'connected') {
      setView('conversation');
      if (audioRef.current) {
        audioRef.current.volume = 0.1; // Lower volume during conversation
      }
    } else if (['closed', 'error'].includes(connectionState)) {
      setView('welcome');
      if (audioRef.current) {
        audioRef.current.volume = 0.3;
      }
    }
  }, [connectionState]);

  const handleStart = async () => {
    try {
      await startSession();
      if (audioRef.current) {
        audioRef.current.play().catch(e => console.error("Audio play failed:", e));
      }
    } catch (error) {
      console.error("Failed to start session:", error);
      alert("Could not access microphone. Please check your browser permissions.");
    }
  };

  const handleEnd = () => {
    closeSession();
  };
  
  return (
    <main className="bg-gradient-to-br from-gray-900 via-purple-900 to-indigo-900 text-white w-full h-screen overflow-hidden flex flex-col items-center justify-center font-sans">
      {view === 'welcome' ? (
        <WelcomeScreen onStart={handleStart} connectionState={connectionState} />
      ) : (
        <ConversationView 
          guruState={guruState} 
          transcripts={transcripts}
          onEnd={handleEnd}
          kundaliVisible={kundaliVisible}
          setKundaliVisible={setKundaliVisible}
          sendTextMessage={sendTextMessage}
          kundaliDetails={kundaliDetails}
          isGeneratingKundali={isGeneratingKundali}
          kundaliImageUrl={kundaliImageUrl}
        />
      )}
      <audio ref={audioRef} src="https://www.chosic.com/wp-content/uploads/2021/04/Mystic-tibet-meditation.mp3" loop>
        Your browser does not support the audio element.
      </audio>
      <footer className="absolute bottom-4 text-xs text-gray-400">
        Music by <a href="https://www.chosic.com/free-music/all/" target="_blank" rel="noopener noreferrer" className="underline">Chosic</a>
      </footer>
    </main>
  );
}
