const express = require('express');
const amqp = require('amqplib');
const cors = require('cors');
const {validateJob} = require('./job');

function createApp(enqueue, validate = validateJob) {
    const app=express();
    app.disable('x-powered-by');
    app.use(express.json({limit:'16kb'}));
    app.use(cors({origin:'http://localhost:3000'}));
    app.post('/tests',async (req,res)=>{
        let test;
        try { test=validate(req.body); }
        catch { return res.status(400).json({error:'Spec de teste local inválida'}); }
        try { await enqueue(test);return res.status(200).type('text/plain').send('Teste enfileirado com sucesso'); }
        catch { return res.status(503).json({error:'Fila indisponível'}); }
    });
    app.use((err,_req,res,_next)=>res.status(err.status===413?413:400).json({error:'Requisição inválida'}));
    return app;
}

async function sendToQueue(test) {
    if (!process.env.AMQP_URL) throw new Error('Configure AMQP_URL');
    const connection=await amqp.connect(process.env.AMQP_URL);
    try {
        const channel=await connection.createConfirmChannel();
        try {
            const queue='testQueue';
            await channel.assertQueue(queue,{durable:true});
            channel.sendToQueue(queue,Buffer.from(JSON.stringify(test)),{persistent:true});
            await channel.waitForConfirms();
        } finally { await channel.close(); }
    } finally { await connection.close(); }
}
if (require.main===module) {
    if (!process.env.AMQP_URL) throw new Error('Configure AMQP_URL');
    createApp(sendToQueue).listen(Number(process.env.PORT || 4000),'127.0.0.1',()=>console.log('Servidor rodando na porta 4000'));
}
module.exports={createApp};
