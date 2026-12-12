import { IntakeError } from './groqIntake.ts';
export const MAX_AUDIO_BYTES = 8 * 1024 * 1024;
const formats:Record<string,string>={'audio/webm':'webm','audio/ogg':'ogg','audio/mp4':'m4a','audio/wav':'wav','audio/x-wav':'wav','audio/mpeg':'mp3'};
export function validateAudio(bytes:Buffer, mime:string):string {
 const type=mime.split(';')[0].trim().toLowerCase();
 if(!formats[type]) throw new IntakeError(415,'AUDIO_FORMAT','Unsupported recording format. Use a browser with WebM, Ogg or MP4 recording.');
 if(!Buffer.isBuffer(bytes)||bytes.length<128) throw new IntakeError(422,'AUDIO_EMPTY','No usable audio was recorded. Speak for at least a second and retry.');
 if(bytes.length>MAX_AUDIO_BYTES) throw new IntakeError(413,'AUDIO_SIZE','Recording is too large. Record a shorter message.');
 const header=bytes.subarray(0,16);
 const signature=type==='audio/webm'?header.subarray(0,4).equals(Buffer.from([0x1a,0x45,0xdf,0xa3])):type==='audio/ogg'?header.toString('ascii',0,4)==='OggS':type==='audio/mp4'?header.toString('ascii',4,8)==='ftyp':type.includes('wav')?header.toString('ascii',0,4)==='RIFF'&&header.toString('ascii',8,12)==='WAVE':header.toString('ascii',0,3)==='ID3'||(header[0]===0xff&&(header[1]&0xe0)===0xe0);
 if(!signature) throw new IntakeError(422,'AUDIO_INVALID','Recording is damaged or does not match its audio format. Please record again.');
 return formats[type];
}
export async function transcribeAudio(bytes:Buffer,mime:string,language:string,signal?:AbortSignal,fetcher:typeof fetch=fetch) {
 const extension=validateAudio(bytes,mime);
 const key=process.env.GROQ_API_KEY?.trim();
 if(!key||/^(?:MY|YOUR)_/i.test(key)) throw new IntakeError(503,'GROQ_UNCONFIGURED','Groq speech transcription is not configured.');
 const model=process.env.GROQ_TRANSCRIPTION_MODEL?.trim()||'whisper-large-v3-turbo';
 const form=new FormData();form.set('file',new Blob([new Uint8Array(bytes)],{type:mime}),`recording.${extension}`);form.set('model',model);form.set('response_format','verbose_json');form.set('temperature','0');
 const codes:Record<string,string>={English:'en',Hindi:'hi',Marathi:'mr'};
 if(codes[language]) form.set('language',codes[language]); // Konkani: auto-detection, not a claimed supported language.
 let response:Response;
 try{response=await fetcher('https://api.groq.com/openai/v1/audio/transcriptions',{method:'POST',headers:{Authorization:`Bearer ${key}`},body:form,redirect:'error',signal:signal?AbortSignal.any([signal,AbortSignal.timeout(30000)]):AbortSignal.timeout(30000)});}
 catch{throw new IntakeError(504,'TRANSCRIPTION_TIMEOUT','Speech transcription was cancelled, timed out or could not connect. Please retry.');}
 if(!response.ok){
  if(response.status===429) throw new IntakeError(429,'GROQ_RATE_LIMIT','Speech transcription is rate limited. Wait before recording again.',30);
  if(response.status===401||response.status===403) throw new IntakeError(503,'GROQ_AUTH_ERROR','Groq rejected the speech API credentials.');
  if(response.status===400||response.status===404) throw new IntakeError(422,'TRANSCRIPTION_REJECTED','Groq could not process this audio or transcription model. Check the recording and backend model configuration.');
  throw new IntakeError(502,'TRANSCRIPTION_UNAVAILABLE','Speech transcription is temporarily unavailable.');
 }
 let data:any;try{data=await response.json()}catch{throw new IntakeError(502,'TRANSCRIPTION_RESPONSE','Speech service returned an unreadable response.');}
 const text=typeof data?.text==='string'?data.text.trim():'';
 const silent=Array.isArray(data?.segments)&&data.segments.length>0&&data.segments.every((s:{no_speech_prob?:number})=>typeof s.no_speech_prob==='number'&&s.no_speech_prob>0.8);
 if(!text||silent||text.length>16000) throw new IntakeError(422,'NO_SPEECH','No clear speech was detected. Check your microphone and try again.');
 return {text,model,language:data.language||null,warning:language==='Konkani'?'Konkani transcription is not verified. Auto-detection was used; review the text carefully.':null};
}
