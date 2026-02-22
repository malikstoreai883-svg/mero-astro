
import React from 'react';
import type { GuruState } from '../types';

interface GuruAvatarProps {
  guruState: GuruState;
}

const stateStyles = {
  idle: 'border-purple-500',
  listening: 'border-yellow-400 animate-pulse',
  speaking: 'border-green-400 scale-105 shadow-lg shadow-green-400/50',
  thinking: 'border-cyan-400 animate-pulse shadow-lg shadow-cyan-400/50',
};

// A static image for when the Guru is not speaking
const idleImageUrl = `https://image.pollinations.ai/prompt/photorealistic%20portrait%20of%20a%20wise%20old%20hindu%20guru,%20long%20white%20beard,%20wearing%20a%20traditional%20nepali%20dhaka%20topi,%20kind%20eyes,%20doing%20namaste%20gesture,%20spiritual%20aura`;

// An animated GIF to simulate talking
const speakingImageUrl = `https://i.pinimg.com/originals/e6/24/7d/e6247d5232798993859463730953a39e.gif`;


export function GuruAvatar({ guruState }: GuruAvatarProps): React.ReactElement {
  const borderStyle = stateStyles[guruState] || stateStyles.idle;
  const isSpeaking = guruState === 'speaking';
  const imageUrl = isSpeaking ? speakingImageUrl : idleImageUrl;

  return (
    <div className="relative w-40 h-40 md:w-48 md:h-48">
      <div 
        className={`absolute inset-0 rounded-full bg-cover bg-center border-4 transition-all duration-300 ${borderStyle}`}
        style={{ backgroundImage: `url(${imageUrl})` }}
      ></div>
      <div 
        className={`absolute inset-0 rounded-full transition-all duration-300 ${borderStyle} blur-md opacity-75`}
      ></div>
    </div>
  );
}
