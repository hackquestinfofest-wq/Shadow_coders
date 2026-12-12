export type VoiceState = 'ready'|'requesting'|'recording'|'transcribing'|'processing'|'speaking'|'muted'|'error';
export function microphoneError(error:unknown):string {
 const name=(error as {name?:string})?.name;
 return name==='NotAllowedError'?'Microphone permission denied. Allow microphone access in site settings, or type your message.':name==='NotFoundError'?'No microphone was found. Connect a microphone or type your message.':name==='NotReadableError'?'Microphone is busy or unavailable. Close other recording apps and retry.':name==='OverconstrainedError'?'The microphone does not support these settings. Try your default microphone.':name==='AbortError'?'Microphone capture was interrupted. Please retry.':error instanceof Error?error.message:'Microphone could not start. You can type your message instead.';
}
export const RECORDING_TYPES=['audio/webm;codecs=opus','audio/webm','audio/ogg;codecs=opus','audio/mp4'];
export class VoiceSession {
 private operation=0;private state:VoiceState='ready';private stream:MediaStream|null=null;private recorder:MediaRecorder|null=null;
 private timer:ReturnType<typeof setTimeout>|null=null;private speechTimer:ReturnType<typeof setTimeout>|null=null;private request:AbortController|null=null;private destroyed=false;private retryAt=0;
 constructor(private onState:(state:VoiceState,note:string)=>void,private onTranscript:(text:string,signal:AbortSignal)=>Promise<string|undefined>){}
 private update(state:VoiceState,note:string){this.state=state;if(!this.destroyed)this.onState(state,note);}
 private releaseTracks(){if(this.timer)clearTimeout(this.timer);this.timer=null;for(const track of this.stream?.getTracks()||[]){track.onended=null;track.stop();}this.stream=null;}
 cancel(announce=true){this.operation++;this.request?.abort();this.request=null;if(this.recorder){this.recorder.onstop=null;this.recorder.ondataavailable=null;this.recorder.onerror=null;if(this.recorder.state!=='inactive')try{this.recorder.stop()}catch{}this.recorder=null;}this.releaseTracks();if(this.speechTimer)clearTimeout(this.speechTimer);this.speechTimer=null;globalThis.speechSynthesis?.cancel();if(announce)this.update('muted','Microphone muted. Select the microphone to speak again.');}
 destroy(){this.destroyed=true;this.cancel(false);}
 async toggle(language:string){
  if(this.state==='recording'){if(this.recorder?.state==='recording'){this.update('transcribing','Finishing recording…');this.recorder.stop();this.releaseTracks();}return;}
  if(['requesting','transcribing','processing','speaking'].includes(this.state)){this.cancel();return;}
  if(Date.now()<this.retryAt){this.update('error','Speech service is rate limited. Please wait before recording again.');return;}
  if(!globalThis.isSecureContext||!navigator.mediaDevices?.getUserMedia){this.update('error','Microphone requires HTTPS or localhost and a supported browser. You can type your message.');return;}
  if(typeof MediaRecorder==='undefined'){this.update('error','This browser cannot record audio. Try Chrome, Edge, Brave or type your message.');return;}
  const mime=RECORDING_TYPES.find(t=>MediaRecorder.isTypeSupported(t));
  if(!mime){this.update('error','No supported audio recording format is available. Please type your message.');return;}
  this.cancel(false);const operation=this.operation;this.update('requesting','Requesting microphone permission…');
  try {
   let stream:MediaStream;
   try{stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true},video:false});}
   catch(err){if((err as {name?:string}).name!=='OverconstrainedError'||operation!==this.operation)throw err;stream=await navigator.mediaDevices.getUserMedia({audio:true,video:false});}
   if(this.destroyed||operation!==this.operation){stream.getTracks().forEach(t=>t.stop());return;}
   this.stream=stream;const recorder=new MediaRecorder(stream,{mimeType:mime,audioBitsPerSecond:64000});this.recorder=recorder;
   const chunks:Blob[]=[];let bytes=0;const start=Date.now();
   recorder.ondataavailable=e=>{if(e.data.size){chunks.push(e.data);bytes+=e.data.size;if(bytes>8*1024*1024){this.cancel(false);this.update('error','Recording exceeded 8 MB. Please record a shorter message.');}}};
   recorder.onerror=()=>{this.cancel(false);this.update('error','Audio recording failed. Check your microphone and retry.');};
   for(const track of stream.getAudioTracks())track.onended=()=>{this.cancel(false);this.update('error','Microphone disconnected. Reconnect it and retry.');};
   recorder.onstop=()=>{this.releaseTracks();this.recorder=null;void this.finish(new Blob(chunks,{type:recorder.mimeType||mime}),Date.now()-start,operation,language);};
   recorder.start(250);this.update('recording','Recording. Select Stop Dictation to send, or leave this page to cancel. Maximum 2 minutes.');
   this.timer=setTimeout(()=>{if(operation===this.operation&&recorder.state==='recording'){recorder.stop();this.releaseTracks();}},120000);
  }catch(error){this.releaseTracks();if(operation===this.operation&&!this.destroyed)this.update('error',microphoneError(error));}
 }
 private async finish(audio:Blob,duration:number,operation:number,language:string){
  if(this.destroyed||operation!==this.operation)return;
  if(audio.size<128||duration<500){this.update('error','Recording was too short or empty. Speak for at least a second and retry.');return;}
  const controller=new AbortController();this.request=controller;
  try{
   this.update('transcribing','Transcribing your recording…');
   const response=await fetch(`/api/voice/transcribe?language=${encodeURIComponent(language)}`,{method:'POST',headers:{'Content-Type':audio.type},body:audio,signal:AbortSignal.any([controller.signal,AbortSignal.timeout(35000)])});
   const data=await response.json().catch(()=>({}));
   if(!response.ok){if(response.status===429)this.retryAt=Date.now()+Math.min(300,Math.max(1,Number(data.retryAfter)||30))*1000;throw new Error(data.error||`Speech transcription failed (HTTP ${response.status}).`);}
   if(typeof data.text!=='string'||!data.text.trim())throw new Error('No speech was detected. Please retry.');
   if(operation!==this.operation)return;
   this.update('processing',data.warning?`${data.warning} Processing your message…`:'Transcribed. You can review or edit the text while AI processes your message.');
   const reply=await this.onTranscript(data.text,controller.signal);
   if(operation!==this.operation)return;
   this.request=null;
   if(reply)this.speak(reply,language,operation,data.warning);else this.update('ready','Microphone is off. Review the AI error or retry using the text input.');
  }catch(error){if(operation===this.operation&&!this.destroyed)this.update('error',controller.signal.aborted?'Voice request cancelled.':microphoneError(error));}
  finally{if(this.request===controller)this.request=null;}
 }
 private speak(text:string,language:string,operation:number,warning?:string){
  const synth=globalThis.speechSynthesis;
  const codes:Record<string,string>={English:'en',Hindi:'hi',Marathi:'mr',Konkani:'kok'};
  const voices=synth?.getVoices()||[];const voice=voices.find(v=>v.lang.toLowerCase().startsWith(codes[language]||'en'));
  if(!synth||typeof SpeechSynthesisUtterance==='undefined'||!voice){this.update('ready',`${warning?warning+' ':''}Response ready. No ${language} speech voice is installed; read the response below.`);return;}
  const utterance=new SpeechSynthesisUtterance(text.slice(0,4000));utterance.voice=voice;utterance.lang=voice.lang;
  const done=(note:string)=>{if(operation===this.operation&&!this.destroyed){if(this.speechTimer)clearTimeout(this.speechTimer);this.speechTimer=null;this.update('ready',note);}};
  utterance.onend=()=>done(`${warning?warning+' ':''}Ready to listen. Select the microphone to speak again.`);
  utterance.onerror=()=>done('Audio playback was interrupted or unavailable. Read the response below.');
  synth.cancel();this.update('speaking','AI speaking. Select the microphone to interrupt; the microphone is off.');
  try{synth.speak(utterance);this.speechTimer=setTimeout(()=>{if(operation===this.operation){synth.cancel();done('Speech playback stopped. Read the response below.');}},60000);}catch{done('Speech playback failed. Read the response below.');}
 }
}
