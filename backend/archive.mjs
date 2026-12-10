import { randomBytes } from 'node:crypto';
import { GetObjectCommand,S3Client } from '@aws-sdk/client-s3';

const idPattern=/^[a-z][a-z0-9-]{1,70}$/;
const topics=new Set(['computing','data','publishing']);
const languages=new Set(['en','tr']);
const errorStatus=(status,message)=>Object.assign(new Error(message),{status});
const invalid=(message)=>errorStatus(400,message);

export function queryInput(params) {
  const term=(params.get('q')??'').trim().normalize('NFC');
  const language=params.get('language')??'en';
  const topic=params.get('topic')??'';
  const year=params.get('year')??'';
  const page=params.get('page')??'1';
  if(term.length>120||/[\p{Cc}\p{Cf}]/u.test(term)||!languages.has(language)||(topic&&!topics.has(topic))||
    (year&&!/^(19|20)\d\d$/.test(year))||!/^(?:[1-9]|[1-4]\d|50)$/.test(page)) {
    throw invalid('invalid');
  }
  return {term,language,topic,year:year?Number(year):null,page:Number(page)};
}

function text(value,max) {
  if(typeof value!=='string'||!value.trim()||value.length>max||/[\p{Cc}\p{Cf}]/u.test(value)) {
    throw invalid('Invalid record text');
  }
  return value.trim();
}

export function document(raw) {
  if(!idPattern.test(raw?.id??'')||!topics.has(raw.topic)||!Number.isInteger(raw.year)||
     raw.year<1900||raw.year>2099||typeof raw.doi!=='string'||!/^10\.\d{4,9}\/[a-z0-9._;()/+-]+$/i.test(raw.doi)) {
    throw invalid('Invalid record metadata');
  }
  return {id:raw.id,year:raw.year,topic:raw.topic,doi:raw.doi,authors:text(raw.authors,300),
    titleEn:text(raw.title?.en,300),titleTr:text(raw.title?.tr,300),
    summaryEn:text(raw.summary?.en,1500),summaryTr:text(raw.summary?.tr,1500)};
}

export function objects(env=process.env) {
  const bucket=env.PAPERS_BUCKET;
  if(!bucket||!/^[a-z0-9][a-z0-9-]{2,62}$/.test(bucket)) throw new Error('Configure an S3 bucket.');
  const endpoint=env.PAPERS_S3_ENDPOINT;
  if(endpoint) {
    const url=new URL(endpoint);
    if(url.protocol!=='https:'&&(url.protocol!=='http:'||url.hostname!=='127.0.0.1')) {
      throw new Error('Use HTTPS or a loopback S3 fixture.');
    }
  }
  return {bucket,client:new S3Client({region:env.AWS_REGION??'us-east-1',endpoint,
    forcePathStyle:Boolean(endpoint),maxAttempts:2})};
}

export async function request(path,{method='GET',body,ndjson=false,env=process.env}={}) {
  const origin=new URL(env.PAPERS_SEARCH_URL??'http://127.0.0.1:19219');
  if(origin.protocol!=='https:'&&(origin.protocol!=='http:'||origin.hostname!=='127.0.0.1')) {
    throw new Error('Use HTTPS or a loopback search fixture.');
  }
  if(origin.username||origin.password||origin.pathname!=='/'||origin.search||origin.hash) throw new Error('Invalid search origin.');
  const headers={};
  if(body!==undefined) headers['content-type']=ndjson?'application/x-ndjson':'application/json';
  if(env.PAPERS_SEARCH_USER&&env.PAPERS_SEARCH_PASSWORD) {
    headers.authorization='Basic '+Buffer.from(env.PAPERS_SEARCH_USER+':'+env.PAPERS_SEARCH_PASSWORD).toString('base64');
  }
  const response=await fetch(new URL(path,origin),{method,headers,redirect:'error',
    body:body===undefined?undefined:ndjson?body:JSON.stringify(body),signal:AbortSignal.timeout(9000)});
  const data=await response.json();
  if(!response.ok) throw errorStatus(response.status,data.error?.type??'Search request rejected');
  return data;
}

function aliasFor(env) {
  const alias=env.PAPERS_ALIAS??'open-papers';
  if(!/^[a-z][a-z0-9-]{2,38}$/.test(alias)) throw new Error('Invalid index alias.');
  return alias;
}

const fields={
  id:{type:'keyword'},year:{type:'integer'},topic:{type:'keyword'},doi:{type:'keyword'},
  authors:{type:'text'},titleEn:{type:'text',analyzer:'english'},summaryEn:{type:'text',analyzer:'english'},
  titleTr:{type:'text',analyzer:'turkish'},summaryTr:{type:'text',analyzer:'turkish'},
};

async function readObject(archive,key,max) {
  const result=await archive.client.send(new GetObjectCommand({Bucket:archive.bucket,Key:key}),
    {abortSignal:AbortSignal.timeout(7000)});
  if(result.ContentLength>max) { result.Body.destroy(); throw invalid('Source object too large'); }
  const chunks=[];
  let length=0;
  for await(const chunk of result.Body) {
    length+=chunk.length;
    if(length>max) throw invalid('Source object too large');
    chunks.push(chunk);
  }
  return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(Buffer.concat(chunks)));
}

export async function rebuild(archive,env=process.env) {
  const alias=aliasFor(env);
  const manifest=await readObject(archive,'manifest.json',120000);
  const keys=manifest?.records;
  if(manifest?.schema!==1||!Array.isArray(keys)||keys.length<1||keys.length>500||
     keys.some((key)=>typeof key!=='string'||!/^records\/[a-z][a-z0-9-]{1,70}\.json$/.test(key))||
     new Set(keys).size!==keys.length) throw invalid('Invalid manifest');
  const docs=[];
  for(let start=0;start<keys.length;start+=8) {
    const rows=await Promise.all(keys.slice(start,start+8).map(async(key)=>{
      const result=document(await readObject(archive,key,24000));
      if(key!=='records/'+result.id+'.json') throw invalid('Manifest identity mismatch');
      return result;
    }));
    docs.push(...rows);
  }
  const index=alias+'-v'+Date.now()+'-'+randomBytes(4).toString('hex');
  await request('/'+index,{method:'PUT',env,body:{
    settings:{number_of_shards:1,number_of_replicas:Number(env.PAPERS_REPLICAS??0)},
    mappings:{dynamic:'strict',properties:fields},
  }});
  let attemptedSwap=false;
  try {
    for(let start=0;start<docs.length;start+=100) {
      const body=docs.slice(start,start+100).flatMap((doc)=>[
        JSON.stringify({index:{_id:doc.id}}),JSON.stringify(doc),
      ]).join('\n')+'\n';
      const published=await request('/'+index+'/_bulk',{method:'POST',env,body,ndjson:true});
      if(published.errors) throw new Error('Bulk indexing failed.');
    }
    await request('/'+index+'/_refresh',{method:'POST',env});
    const result=await request('/'+index+'/_count',{env});
    if(result.count!==docs.length) throw new Error('Replacement index count mismatch.');
    attemptedSwap=true;
    const swapped=await request('/_aliases',{method:'POST',env,body:{actions:[
      {remove:{index:alias+'-v*',alias,must_exist:false}},
      {add:{index,alias}},
    ]}});
    if(!swapped.acknowledged) throw new Error('Alias update was not acknowledged.');
    return {index,alias,count:docs.length};
  } catch(error) {
    if(!attemptedSwap) await request('/'+index,{method:'DELETE',env}).catch(()=>{});
    throw error;
  }
}

export async function search(input,env=process.env) {
  const {term,language,year,topic,page}=input;
  const local=language==='tr'?'Tr':'En';
  const other=language==='tr'?'En':'Tr';
  const size=4;
  const result=await request('/'+aliasFor(env)+'/_search',{method:'POST',env,body:{
    size,from:(page-1)*size,track_total_hits:true,
    query:{bool:{
      must:term?[{multi_match:{query:term,fields:['title'+local+'^4','summary'+local+'^2',
        'title'+other,'summary'+other,'authors'],operator:'and'}}]:[{match_all:{}}],
      filter:[...(topic?[{term:{topic}}]:[]),...(year?[{term:{year}}]:[])],
    }},
    sort:term?['_score',{year:'desc'},{id:'asc'}]:[{year:'desc'},{id:'asc'}],
  }});
  return {items:result.hits.hits.map((hit)=>publicRecord(hit._source)),total:result.hits.total.value,page,size};
}

export async function detail(id,env=process.env) {
  if(!idPattern.test(id)) throw errorStatus(404,'missing');
  const result=await request('/'+aliasFor(env)+'/_doc/'+id,{env});
  return publicRecord(result._source);
}

function publicRecord(record) {
  return {id:record.id,title:{en:record.titleEn,tr:record.titleTr},
    summary:{en:record.summaryEn,tr:record.summaryTr},authors:record.authors,
    year:record.year,topic:record.topic,doi:record.doi};
}
