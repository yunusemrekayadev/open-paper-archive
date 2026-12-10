import { randomBytes } from 'node:crypto';
import { writeFile, readFile } from 'node:fs/promises';
import { setTimeout } from 'node:timers/promises';
import { CreateBucketCommand,HeadBucketCommand,PutObjectCommand } from '@aws-sdk/client-s3';
import { objects, request, rebuild } from './archive.mjs';

if (process.argv.includes('--prepare')) {
  const settings=[
    'AWS_REGION=us-east-1','AWS_ACCESS_KEY_ID=archive'+randomBytes(10).toString('hex'),
    'AWS_SECRET_ACCESS_KEY='+randomBytes(25).toString('hex'),
    'PAPERS_S3_ENDPOINT=http://127.0.0.1:19019','PAPERS_BUCKET=open-paper-records',
    'PAPERS_SEARCH_URL=http://127.0.0.1:19219','PAPERS_ALIAS=open-papers',
    'PAPERS_BIND=127.0.0.1','PAPERS_PORT=18792','PAPERS_KEY='+randomBytes(32).toString('hex'),
  ].join('\n');
  try {
    await writeFile(new URL('.env',import.meta.url),settings+'\n',{flag:'wx',mode:0o600});
    console.log('Created ignored fixture settings.');
  } catch(error) {
    if (error.code!=='EEXIST') throw error;
    console.log('Kept existing fixture settings.');
  }
} else {
  const archive=objects();
  try {
    if (process.argv.includes('--seed')) {
      if (new URL(process.env.PAPERS_S3_ENDPOINT).hostname!=='127.0.0.1') throw new Error('Seed only on loopback.');
      for (let attempt=0;attempt<50;attempt++) {
        try {
          await request('/_cluster/health?wait_for_status=yellow&timeout=2s');
          try { await archive.client.send(new HeadBucketCommand({Bucket:archive.bucket})); }
          catch (error) {
            if (error.$metadata?.httpStatusCode!==404) throw error;
            await archive.client.send(new CreateBucketCommand({Bucket:archive.bucket}));
          }
          break;
        } catch (error) {
          if(attempt===49) throw error;
          await setTimeout(1000);
        }
      }
      const fixture=JSON.parse(await readFile(new URL('../fixtures/papers.json',import.meta.url),'utf8'));
      for (const record of fixture) {
        await archive.client.send(new PutObjectCommand({Bucket:archive.bucket,Key:'records/'+record.id+'.json',
          Body:JSON.stringify(record),ContentType:'application/json'}));
      }
      const manifest={schema:1,records:fixture.map((record)=>'records/'+record.id+'.json')};
      await archive.client.send(new PutObjectCommand({Bucket:archive.bucket,Key:'manifest.json',
        Body:JSON.stringify(manifest),ContentType:'application/json'}));
    }
    console.log(JSON.stringify(await rebuild(archive)));
  } finally { archive.client.destroy(); }
}
