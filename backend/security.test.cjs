const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');
const {once}=require('node:events');
const {createApp}=require('./index');
const {runJob}=require('./worker');
const {validateJob}=require('./job');

test('only existing sandboxed spec, process receives discrete arguments',()=>{
    const root=fs.mkdtempSync(path.join(os.tmpdir(),'spec-fixture-'));
    try {
        fs.mkdirSync(path.join(root,'cypress/e2e'),{recursive:true});
        fs.writeFileSync(path.join(root,'cypress/e2e/fixture.cy.js'),'// fixture only');
        const validate=x=>validateJob(x,root);
        const good={name:'fixture',url:'cypress/e2e/fixture.cy.js'};
        for(const url of ['https://example.invalid','../fixture.cy.js','cypress/e2e/../fixture.cy.js','cypress/e2e/missing.cy.js','cypress/e2e/fixture with spaces.cy.js']){
            assert.throws(()=>validate({name:'fixture',url}));
        }
        let calls=0;
        const fake=(file,args,options,cb)=>{
            calls++;
            assert.equal(file,process.execPath);
            assert.deepEqual(args.slice(1),['run','--spec',good.url]);
            assert.equal(options.shell,false);
            cb(null);
        };
        runJob({...good,url:'https://example.invalid'},err=>assert.ok(err),fake,validate);
        assert.equal(calls,0);
        runJob(good,err=>assert.ifError(err),fake,validate);
        assert.equal(calls,1);
    } finally {fs.rmSync(root,{recursive:true,force:true});}
});
test('API validates before enqueue; no broker connection',async t=>{
    let queued=0;
    const app=createApp(async()=>{queued++;},x=>{if(x.url!=='cypress/e2e/fixture.cy.js')throw Error('invalid');return x;});
    const server=app.listen(0,'127.0.0.1');await once(server,'listening');t.after(()=>server.close());
    const post=body=>fetch('http://127.0.0.1:'+server.address().port+'/tests',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
    assert.equal((await post({name:'fixture',url:'https://example.invalid'})).status,400);
    assert.equal(queued,0);
    assert.equal((await post({name:'fixture',url:'cypress/e2e/fixture.cy.js'})).status,200);
    assert.equal(queued,1);
});
