
import React from 'react';
import { GuruAvatar } from './GuruAvatar';
import { MicrophoneIcon } from './Icons';
import type { ConnectionState } from '../types';

interface WelcomeScreenProps {
  onStart: () => void;
  connectionState: ConnectionState;
}

export default function WelcomeScreen({ onStart, connectionState }: WelcomeScreenProps): React.ReactElement {
  const isLoading = connectionState === 'connecting';

  return (
    <div className="flex flex-col items-center justify-center text-center p-8">
      <GuruAvatar guruState="idle" />
      <h1 className="text-4xl md:text-5xl font-bold mt-6 text-yellow-300 tracking-wider">
        केशवानन्द गुरुसँग कुरा गर्नुहोस्
      </h1>
      <p className="mt-4 text-lg text-gray-300 max-w-md">
        आफ्नो ज्योतिषीय प्रश्नहरूको जवाफ पाउनुहोस्। गुरुसँग प्रत्यक्ष कुराकानी गर्न सुरु गर्नुहोस्।
      </p>
      <button
        onClick={onStart}
        disabled={isLoading}
        className="mt-10 px-8 py-4 bg-yellow-500 text-gray-900 font-bold rounded-full shadow-lg hover:bg-yellow-400 transform hover:scale-105 transition-all duration-300 ease-in-out focus:outline-none focus:ring-4 focus:ring-yellow-300 disabled:bg-gray-500 disabled:cursor-not-allowed flex items-center gap-3"
      >
        {isLoading ? (
          <>
            <svg className="animate-spin -ml-1 mr-3 h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
            </svg>
            जडान हुँदैछ...
          </>
        ) : (
          <>
            <MicrophoneIcon className="w-6 h-6" />
            सुरु गर्नुहोस्
          </>
        )}
      </button>
      {connectionState === 'error' && (
        <p className="mt-4 text-red-400">जडान हुन सकेन। कृपया माइक्रोफोन अनुमति जाँच गर्नुहोस्।</p>
      )}
    </div>
  );
}
