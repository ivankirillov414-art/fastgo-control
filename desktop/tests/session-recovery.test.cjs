const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const {randomUUID} = require('node:crypto');
const {Store} = require('../store.cjs');
const {Synchronizer, transient} = require('../sync.cjs');

test('same-account login recovers five SQLite operations and preserves a conflict', async t => {
  const actor = 'fixture';
  const store = new Store(':memory:');
  t.after(() => store.close());
  store.setting('printer', 'Fixture printer');
  store.setting('remote_print', true);
  for (let i = 0; i < 6; i++) {
    store.localWrite(actor, 'create', {kind:'repair', request_id:randomUUID(), model:'Fixture',first_name:'Тест',last_name:'Тест',brand:'Fixture',phone:'+70000000000'});
  }
  store.mark(store.pending(actor)[0].seq, 'conflict', {error:'fixture conflict'});
  const conflict = store.conflicts(actor);
  const pending = store.pending(actor).slice(1).map(op => op.request_id);
  let refreshStatus = 503;
  const sent = [];
  const session = {access_token:'new', refresh_token:'new-refresh', user_id:actor, expires_at:Date.now()/1000+3600};
  const source = fs.readFileSync(require.resolve('../main.cjs'), 'utf8');
  const context = vm.createContext({
    AbortSignal, transient, BASE:'', KEY:'fixture', nextProbe:0, online:false, refreshing:null,
    credentials:{...session, access_token:'old', expires_at:0},
    net:{isOnline:()=>true, fetch:async (url, options) => {
      if (url.includes('grant_type=refresh_token')) return new Response(null, {status:refreshStatus});
      if (url.includes('grant_type=password')) {
        if (JSON.parse(options.body).password === 'wrong') return Response.json({error_description:'Неверная почта или пароль'}, {status:400});
        return Response.json(session);
      }
      assert.equal(options.headers.Authorization, 'Bearer new');
      const {action,params} = JSON.parse(options.body);
      if (action === 'create') sent.push(params.request_id);
      return Response.json(action === 'create' ? {id:params.desktop_id} : {record:{id:params.id,kind:'repair',revision:1}});
    }}
  });
  vm.runInContext('function persistSession(value){credentials=value;}\n' +
    source.slice(source.indexOf('async function validToken'), source.indexOf('const remote=')), context);
  const remote = (action,params) => context.cloud('/functions/v1/fastgo-workshop-api',{action,params});
  const sync = new Synchronizer(store,remote);
  await sync.run(actor);
  assert.match(sync.lastError,/временно недоступен/);
  assert.ok(context.nextProbe > Date.now());
  const login = password => context.cloud('/auth/v1/token?grant_type=password',{password});
  await assert.rejects(login('wrong'), {message:'Неверная почта или пароль',status:400});
  await login('fixture');
  assert.equal(context.nextProbe,0);
  refreshStatus = 400;
  await sync.run(actor);
  assert.match(sync.lastError,/Войдите в FastGo снова/);
  assert.deepEqual(store.stats(actor),{pending:5,conflicts:1,records:6});
  assert.deepEqual(sent,[]);
  context.persistSession(await login('fixture'));
  await sync.run(actor);
  assert.deepEqual(sent,pending);
  assert.deepEqual(store.conflicts(actor),conflict);
  assert.deepEqual(store.stats(actor),{pending:0,conflicts:1,records:6});
  assert.equal(context.credentials.user_id,actor);
  assert.equal(store.setting('printer'),'Fixture printer');
  assert.equal(store.setting('remote_print'),true);
});

for (const [read,status] of [['get',403],['catalog',400]]) {
  test('acknowledged create stays done after '+read+' returns '+status, async t => {
    const store = new Store(':memory:');
    t.after(() => store.close());
    const actor = 'fixture';
    const id = randomUUID();
    store.localWrite(actor,'create',{kind:'repair',request_id:id,first_name:'Тест',last_name:'Тест',brand:'Fixture',model:'Fixture',phone:'+70000000000'});
    const writes = [];
    const sync = new Synchronizer(store,async (action,params) => {
      if (action === 'create') {
        writes.push(params.request_id);
        return {id};
      }
      if (action === read) throw Object.assign(Error('Read rejected'),{status});
      return {record:{id,kind:'repair',revision:1}};
    });
    await sync.run(actor);
    assert.equal(store.db.prepare('SELECT status FROM outbox WHERE request_id=?').get(id).status,'done');
    assert.deepEqual(store.pending(actor),[]);
    assert.equal(sync.lastError,'Read rejected');
    await sync.run(actor);
    assert.deepEqual(writes,[id]);
  });
}
