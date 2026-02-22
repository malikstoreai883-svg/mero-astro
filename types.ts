
export type ConnectionState = 'idle' | 'connecting' | 'connected' | 'error' | 'closed';
export type GuruState = 'idle' | 'listening' | 'speaking' | 'thinking';
export type Transcript = {
  id: number;
  speaker: 'user' | 'guru';
  text: string;
};
export type KundaliDetails = {
  rashi: string;
  mainGraha: string;
  currentDasha: string;
  birthDate: string;
};
