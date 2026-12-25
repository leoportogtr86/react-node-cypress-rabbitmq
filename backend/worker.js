const amqp = require('amqplib');
const {execFile} = require('node:child_process');
const {validateJob} = require('./job');
function runJob(raw, callback, execute=execFile, validate=validateJob) {
    let test;
    try { test=validate(raw); }
    catch (err) { return callback(err); }
    // Separate arguments; no shell, npx interpolation, or external spec URL.
    const cli=require.resolve('cypress/bin');
    return execute(process.execPath,[cli,'run','--spec',test.url],
        {cwd:__dirname,timeout:120000,maxBuffer:1024*1024,shell:false},callback);
}
async function startWorker() {
    if (!process.env.AMQP_URL) throw new Error('Configure AMQP_URL');
    const connection=await amqp.connect(process.env.AMQP_URL);
    const channel=await connection.createChannel();
    const queue='testQueue';
    await channel.assertQueue(queue,{durable:true});
    await channel.prefetch(1);
    await channel.consume(queue,msg=>{
        if (!msg) return;
        let test;
        try { test=JSON.parse(msg.content.toString()); }
        catch { channel.nack(msg,false,false);return; }
        runJob(test,error=>{
            if (error) { console.error('Teste rejeitado ou falhou');channel.nack(msg,false,false); }
            else { channel.ack(msg); }
        });
    },{noAck:false});
}
if(require.main===module) startWorker().catch(()=>{ console.error('Falha ao iniciar o worker');process.exitCode=1; });
module.exports={runJob};
