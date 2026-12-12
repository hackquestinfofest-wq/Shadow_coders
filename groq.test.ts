import test from 'node:test';
import assert from 'node:assert/strict';
import {generateGroqDraft,runGroqIntake,IntakeError} from '../server/groqIntake.ts';
import {getDatabase,closeDatabase} from '../server/db.ts';
process.env.CYBERRESOLVE_DB_PATH=':memory:';
const draft={category:'',summary:'',suspectUpi:'',suspectPhone:'',suspectUrl:'',transactionId:'',amountInr:'',incidentDate:'',reply:'Do not share secrets. What happened?',recommendedNextSteps:['Review the draft before submitting.'],followUpQuestions:['When did it happen?']};
const response=()=>Response.json({choices:[{finish_reason:'stop',message:{content:JSON.stringify(draft)}}]});
const fake=(async()=>response()) as typeof fetch;
test('Groq missing or placeholder key fails explicitly',async()=>{process.env.GROQ_API_KEY='';await assert.rejects(generateGroqDraft([],'Help with a scam','English',fake),(e:IntakeError)=>e.code==='GROQ_UNCONFIGURED');process.env.GROQ_API_KEY='MY_GROQ_API_KEY';await assert.rejects(generateGroqDraft([],'Help with a scam','English',fake),(e:IntakeError)=>e.code==='GROQ_UNCONFIGURED')});
test('fixed endpoint, bounded history, configurable tokens and all requested languages',async()=>{
 process.env.GROQ_API_KEY='synthetic-test-key';process.env.AI_MAX_OUTPUT_TOKENS='999999';
 for(const language of ['English','Hindi','Marathi','Konkani']){
 await generateGroqDraft(Array.from({length:20},()=>({role:'user' as const,content:'x'.repeat(5000)})),'A test question',language,(async(url,init)=>{
 assert.equal(url,'https://api.groq.com/openai/v1/chat/completions');const body=JSON.parse(String(init?.body));assert.equal(body.messages.length,8);assert.equal(body.max_completion_tokens,4096);assert.ok(body.messages[0].content.includes(language));assert.equal(body.messages[1].content.length,2000);return response();}) as typeof fetch);
 }
});
for(const [status,code] of [[401,'GROQ_AUTH_ERROR'],[403,'GROQ_AUTH_ERROR'],[404,'GROQ_MODEL_ERROR'],[400,'GROQ_MODEL_ERROR'],[429,'GROQ_RATE_LIMIT'],[500,'GROQ_UNAVAILABLE']] as const)
 test('provider HTTP '+status,async()=>{process.env.GROQ_API_KEY='synthetic-test-key';await assert.rejects(generateGroqDraft([],'Test','English',(async()=>new Response('',{status,headers:{'Retry-After':'2'}})) as typeof fetch),(e:IntakeError)=>e.code===code)});
test('timeout and invalid/empty responses never become fake replies',async()=>{
 for(const fetcher of [(async()=>{throw new Error('timeout')}) as typeof fetch,(async()=>Response.json({choices:[]})) as typeof fetch,(async()=>Response.json({choices:[{finish_reason:'length',message:{content:'{}'}}]})) as typeof fetch,(async()=>Response.json({choices:[{finish_reason:'stop',message:{content:JSON.stringify({...draft,amountInr:123})}}]})) as typeof fetch]) await assert.rejects(generateGroqDraft([],'Test','English',fetcher),IntakeError);
});
test('owned history persists, context carries, failures save nothing and concurrent duplicate blocked',async()=>{
 const db=getDatabase();const owner='usr_demo_citizen_1042';
 const first=await runGroqIntake(db,owner,{transcript:'A fictional scam question'},fake);
 const second=await runGroqIntake(db,owner,{transcript:'It was yesterday',conversationId:first.conversationId},(async(_url,init)=>{const body=JSON.parse(String(init?.body));assert.ok(body.messages.some((m:{content:string})=>m.content==='A fictional scam question'));return response();}) as typeof fetch);
 assert.equal(second.conversationId,first.conversationId);
 assert.equal((db.prepare('SELECT count(*) AS n FROM chat_messages WHERE session_id=?').get(first.conversationId) as {n:number}).n,4);
 await assert.rejects(runGroqIntake(db,'unrelated-user',{transcript:'Read their history',conversationId:first.conversationId},fake),(e:IntakeError)=>e.code==='CONVERSATION_NOT_FOUND');
 let release!:()=>void;const gate=new Promise<void>(resolve=>release=resolve);
 const pending=runGroqIntake(db,owner,{transcript:'Delayed question',conversationId:first.conversationId},(async()=>{await gate;return response()}) as typeof fetch);
 await assert.rejects(runGroqIntake(db,owner,{transcript:'Duplicate'},fake),(e:IntakeError)=>e.code==='AI_REQUEST_ACTIVE');release();await pending;
 const before=(db.prepare('SELECT count(*) AS n FROM chat_messages').get() as {n:number}).n;
 await assert.rejects(runGroqIntake(db,owner,{transcript:'Provider failure'},(async()=>new Response('',{status:500})) as typeof fetch));
 assert.equal((db.prepare('SELECT count(*) AS n FROM chat_messages').get() as {n:number}).n,before);
 const fenced=await generateGroqDraft([],'What happened?','English',(async()=>Response.json({choices:[{finish_reason:'stop',message:{content:'```json\n'+JSON.stringify(draft)+'\n```'}}]})) as typeof fetch);
 assert.equal(fenced.reply,draft.reply);
 const secondMessages: string[] = [];
 await runGroqIntake(db,owner,{transcript:'Check summary',conversationId:first.conversationId},(async(_url,init)=>{const body=JSON.parse(String(init?.body));secondMessages.push(...body.messages.map((m:{content:string})=>m.content));return response();}) as typeof fetch);
 assert.ok(secondMessages.some(c=>c.includes('Do not share secrets.') && !c.includes('"recommendedNextSteps"')));
 closeDatabase();
});
