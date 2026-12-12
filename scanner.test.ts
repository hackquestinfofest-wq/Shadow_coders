import test from "node:test";
import assert from "node:assert/strict";
import {parseUpiInput} from "../src/features/awareness/utils/upiParser.ts";
import {classifyQrVerification} from "../src/features/awareness/utils/qrVerdict.ts";
import {checkUrlWithReputationProvider, clearReputationCacheForTests, performWebsiteSafetyCheck} from "../server/reputation.ts";
import {getDatabase, closeDatabase} from "../server/db.ts";
import {lookupRegistryRecords} from "../server/registry.ts";
process.env.CYBERRESOLVE_DB_PATH=":memory:";
const verdict=(raw:string)=>classifyQrVerification({details:parseUpiInput(raw,"image"),registrySummary:null,registryChecked:false,urlResult:null,verifiedAt:"test"});
test("UPI extracts all payment fields",()=>{
 const p=parseUpiInput("upi://pay?pa=demo@bank&pn=Refund%20Desk&am=15000&cu=INR&tn=Test&tr=123","image");
 assert.equal(p.isValidPaymentRequest,true);assert.equal(p.requestedAmount,15000);assert.equal(p.recipientName,"Refund Desk");assert.equal(p.transactionRef,"123");assert.equal(p.transactionNote,"Test");
});
test("Missing amount remains unspecified",()=>assert.equal(parseUpiInput("upi://pay?pa=demo@bank").requestedAmount,null));
for(const suffix of ["&am=-1","&am=Infinity","&am=1.234","&cu=USD","&pa=other@bank","&pn=%ZZ"])
 test("reject malformed payment "+suffix,()=>assert.equal(parseUpiInput("upi://pay?pa=demo@bank"+suffix).isValidPaymentRequest,false));
test("unsupported payment operation",()=>assert.equal(parseUpiInput("upi://collect?pa=demo@bank").isValidPaymentRequest,false));
test("plain text stays inert",()=>assert.equal(parseUpiInput("Hello, QR","image").inputKind,"plain_text"));
test("script is blocked but not an invented threat-intelligence verdict",()=>{const v=verdict("javascript:alert(1)");assert.equal(v.tier,"yellow");assert.equal(v.interactionBlocked,true)});
test("unchecked website never green",()=>assert.equal(verdict("https://example.com").tier,"grey"));
test("unchecked payment never green",()=>assert.equal(verdict("upi://pay?pa=demo@bank").tier,"grey"));
test("oversized payload blocked",()=>assert.equal(parseUpiInput("x".repeat(3000),"image").isProhibitedPayload,true));
test("reputation provider fails closed and only contacts Google",async()=>{
 process.env.GOOGLE_SAFE_BROWSING_API_KEY="";
 assert.equal((await checkUrlWithReputationProvider("https://example.com")).verified,false);
 process.env.GOOGLE_SAFE_BROWSING_API_KEY="test-only";process.env.GOOGLE_SAFE_BROWSING_METHOD="urls";
 for(const payload of [[],{error:"bad"},{threats:"bad"},{}]){
  clearReputationCacheForTests();const r=await checkUrlWithReputationProvider("https://example.com",(async()=>Response.json(payload)) as typeof fetch);assert.equal(r.verified,false);
 }
 clearReputationCacheForTests();
 const fetcher=(async(url: string|URL|Request)=>{assert.equal(new URL(String(url)).hostname,"safebrowsing.googleapis.com");return Response.json({cacheDuration:"300s",threats:[{threatTypes:["MALWARE"]}]})}) as typeof fetch;
 const r=await performWebsiteSafetyCheck(getDatabase(),{url:"https://example.com"},fetcher);assert.equal(r.status,"Known Dangerous Link");
 clearReputationCacheForTests();process.env.GOOGLE_SAFE_BROWSING_API_KEY="";
 const apk=await performWebsiteSafetyCheck(getDatabase(),{url:"https://example.com/app.apk"});assert.equal(apk.status,"Unable to Verify");
});
test("demo registry labels reports without claiming official proof",async()=>{
 const r=await lookupRegistryRecords(getDatabase(),"upi","demo@bank");assert.equal(r.source,"local_sqlite");assert.ok(r.summary.totalReports>0);assert.notEqual(r.summary.status,"Official Warning");closeDatabase();
});
