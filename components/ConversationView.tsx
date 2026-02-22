
import React, { useRef, useEffect, useState } from 'react';
import { GuruAvatar } from './GuruAvatar';
import type { GuruState, Transcript, KundaliDetails } from '../types';
import { PowerIcon, SendIcon, CloseIcon } from './Icons';

interface ConversationViewProps {
  guruState: GuruState;
  transcripts: Transcript[];
  onEnd: () => void;
  kundaliVisible: boolean;
  setKundaliVisible: (visible: boolean) => void;
  sendTextMessage: (message: string) => void;
  kundaliDetails: KundaliDetails | null;
  isGeneratingKundali: boolean;
  kundaliImageUrl: string;
}

const simpleMarkdownToHtml = (text: string) => {
    if (!text) return '';
    // Links: [text](url) -> <a href="url" target="_blank">text</a>
    let html = text.replace(/\[([^\]]+)\]\((https?:\/\/[^\s\)]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer" class="underline text-yellow-300">$1</a>');
    // Escape basic HTML to prevent injection from other parts of the text
    html = html.replace(/</g, '&lt;').replace(/>/g, '&gt;');
    // Re-enable the links we just created
    html = html.replace(/&lt;a href/g, '<a href').replace(/&gt;([^<]*)&lt;\/a&gt;/g, '>$1</a>');
    return html;
}


export default function ConversationView({ guruState, transcripts, onEnd, kundaliVisible, setKundaliVisible, sendTextMessage, kundaliDetails, isGeneratingKundali, kundaliImageUrl }: ConversationViewProps): React.ReactElement {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [textInput, setTextInput] = useState('');

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [transcripts]);
  
  const handleTextSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (textInput.trim()) {
      sendTextMessage(textInput);
      setTextInput('');
    }
  };

  const staticKundaliUrl = `https://upload.wikimedia.org/wikipedia/commons/thumb/6/69/North_Indian_Style_Horoscope.svg/800px-North_Indian_Style_Horoscope.svg.png`;

  return (
    <div className="w-full h-full flex flex-col items-center justify-between p-4 md:p-8 relative">
      {kundaliVisible && (
        <div className="absolute inset-0 bg-black bg-opacity-80 flex items-center justify-center z-50 p-4 backdrop-blur-sm" onClick={() => setKundaliVisible(false)}>
          <div className="bg-gradient-to-br from-yellow-50 to-amber-100 p-4 rounded-lg shadow-2xl relative max-w-md w-full" onClick={e => e.stopPropagation()}>
            <button onClick={() => setKundaliVisible(false)} className="absolute -top-3 -right-3 bg-red-600 text-white rounded-full p-1.5 z-10 hover:bg-red-700 transition-transform hover:scale-110">
              <CloseIcon className="w-5 h-5" />
            </button>
            <h3 className="text-gray-800 text-center text-lg font-bold mb-4">तपाईंको व्यक्तिगत कुण्डली</h3>
            <div className="relative p-4 border-4 border-yellow-700 aspect-square flex items-center justify-center">
              {isGeneratingKundali ? (
                <div className="text-center text-gray-800">
                  <svg className="animate-spin mx-auto h-10 w-10 text-purple-800" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                  </svg>
                  <p className="mt-2 font-semibold">कुण्डली तयार हुँदैछ...</p>
                </div>
              ) : (
                <>
                  <img src={kundaliImageUrl || staticKundaliUrl} alt="Kundali Chart" className="absolute inset-0 w-full h-full object-contain"/>
                  <div className="relative z-10 text-gray-900 bg-white/70 backdrop-blur-sm p-3 rounded-md space-y-2 text-base shadow-lg">
                      {kundaliDetails ? (
                          <>
                              <p><strong className="font-semibold">जन्म मिति:</strong> {kundaliDetails.birthDate}</p>
                              <p><strong className="font-semibold">राशि:</strong> {kundaliDetails.rashi}</p>
                              <p><strong className="font-semibold">मुख्य ग्रह:</strong> {kundaliDetails.mainGraha}</p>
                              <p><strong className="font-semibold">वर्तमान दशा:</strong> {kundaliDetails.currentDasha}</p>
                          </>
                      ) : (
                          <p>विवरण उपलब्ध छैन।</p>
                      )}
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      <div className="absolute top-4 right-4 z-10">
        <button 
          onClick={onEnd}
          className="p-3 bg-red-600 rounded-full hover:bg-red-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-gray-900 focus:ring-red-500 transition-colors"
          aria-label="End conversation"
        >
          <PowerIcon className="w-6 h-6 text-white" />
        </button>
      </div>

      <div className="flex flex-col items-center">
        <GuruAvatar guruState={guruState} />
        <p className="mt-4 text-yellow-400 capitalize text-lg animate-pulse">
            {guruState === 'thinking' ? 'सोच्दै छु...' : `${guruState}...`}
        </p>
      </div>
      
      <div 
        ref={scrollRef}
        className="w-full max-w-3xl flex-grow overflow-y-auto my-4 p-4 bg-black bg-opacity-30 rounded-lg backdrop-blur-sm scrollbar-thin scrollbar-thumb-purple-400 scrollbar-track-transparent"
      >
        <div className="flex flex-col gap-4">
          {transcripts.map((t) => (
            <div key={t.id} className={`flex items-start gap-2 ${t.speaker === 'user' ? 'justify-end' : 'justify-start'}`}>
              <div className={`max-w-xs md:max-w-md p-3 rounded-2xl ${t.speaker === 'user' ? 'bg-blue-600 rounded-br-none' : 'bg-purple-700 rounded-bl-none'}`}>
                {t.speaker === 'guru' ? (
                   <div 
                    style={{ whiteSpace: 'pre-wrap' }}
                    className="text-white" 
                    dangerouslySetInnerHTML={{ __html: simpleMarkdownToHtml(t.text) }} 
                  />
                ) : (
                  <p className="text-white">{t.text}</p>
                )}
              </div>
            </div>
          ))}
          {transcripts.length === 0 && (
            <div className="text-center text-gray-400 h-full flex items-center justify-center">
              <p>गुरुले स्वागत गर्दै हुनुहुन्छ...</p>
            </div>
          )}
        </div>
      </div>

      <div className="w-full max-w-3xl">
        <form onSubmit={handleTextSubmit} className="flex items-center gap-2 p-2 bg-black bg-opacity-30 rounded-full backdrop-blur-sm">
          <input
            type="text"
            value={textInput}
            onChange={(e) => setTextInput(e.target.value)}
            placeholder="यहाँ प्रश्न टाइप गर्नुहोस्..."
            className="flex-grow bg-transparent text-white placeholder-gray-400 focus:outline-none px-4 py-2"
          />
          <button type="submit" className="p-3 bg-yellow-500 rounded-full hover:bg-yellow-400 disabled:bg-gray-600 transition-colors" disabled={!textInput.trim()}>
            <SendIcon className="w-6 h-6 text-gray-900" />
          </button>
        </form>
      </div>
    </div>
  );
}
