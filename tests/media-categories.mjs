import assert from 'node:assert/strict';
import fs from 'node:fs';
const source=fs.readFileSync(new URL('../lib/services/chat.service.supabase.js',import.meta.url),'utf8')
 .replace("import getSupabaseClient from '../supabase/client.js';",'const getSupabaseClient=()=>globalThis.mediaTestClient;')
 .replace("import { expressionDetails } from '../chat-expressions.js';",'const expressionDetails=()=>null;');
const records=['sticker','sticker',...Array(32).fill('image'),'voice','voice','file','text'].map((message_type,index)=>({id:String(index).padStart(3,'0'),chat_id:'room',message_type,created_at:new Date(Date.UTC(2026,11,7,12,0,-index)).toISOString()}));
globalThis.mediaTestClient={from(table){assert.equal(table,'messages');let data=[...records];return{select(){return this},eq(key,value){data=data.filter(row=>row[key]===value);return this},in(key,values){data=data.filter(row=>values.includes(row[key]));return this},or(query){const cutoff=query.match(/created_at.lt.([^,]+)/)[1];data=data.filter(row=>row.created_at<cutoff);return this},order(){return this},async limit(size){return{data:data.slice(0,size),error:null}}}}};
const {default:ChatService}=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
const images=await ChatService.getMedia('room',null,'image');
assert.equal(images.success,true);assert.equal(images.data.length,30);assert.ok(images.olderCursor);assert.ok(images.data.every(row=>row.message_type==='image'));
const older=await ChatService.getMedia('room',images.olderCursor,'image');assert.equal(older.data.length,2);assert.equal(older.olderCursor,null);
assert.equal(new Set([...images.data,...older.data].map(row=>row.id)).size,32);
for(const[category,count]of[['voice',2],['file',1]]){const result=await ChatService.getMedia('room',null,category);assert.equal(result.data.length,count);assert.ok(result.data.every(row=>row.message_type===category));assert.equal(result.olderCursor,null)}
assert.equal((await ChatService.getMedia('room',null,'sticker')).success,false);
const mixed=await ChatService.getMessages('room',null,true);assert.ok(mixed.data.every(row=>['image','voice','file'].includes(row.message_type)));
const history=await ChatService.getMessages('room');assert.ok(history.data.some(row=>row.message_type==='sticker'));
console.log('PASS: media type filtering before pagination, independent cursors, no stickers in media, stickers retained in history');
