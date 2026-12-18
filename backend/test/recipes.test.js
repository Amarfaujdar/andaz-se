import { once } from 'node:events'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createApp } from '../src/app.js'
import { readConfig } from '../src/config/env.js'
import { normalize, sampleRecipe, echoVoice } from '../src/services/recipes.js'
import { jobService } from '../src/services/jobs.js'
import Job from '../src/models/ProcessingJob.js'
import { Post } from '../src/models/Community.js'

test('sample route works without a cloud identity, private recipes and Echo do not', async t=>{
  const app=createApp(readConfig({}))
  const server=app.listen(0,'127.0.0.1')
  t.after(()=>server.close())
  await once(server,'listening')
  const url='http://127.0.0.1:'+server.address().port+'/api/recipes/'
  const data=await (await fetch(url+'sample-3')).json()
  assert.deepEqual(data,sampleRecipe('gajar-halwa-001'))
  assert.equal(data.steps[1].title,'Warm Ghee & Sauté')
  assert.equal((await fetch(url+'a'.repeat(32))).status,404)
  assert.equal((await fetch(url+'sample-3/echo',{method:'POST'})).status,401)
})
test('normalization retains timing and qualitative cues without media',()=>{
  const recipe=normalize({id:'demo',title:'Chai',steps:['Stir ghee in kadhai on low heat','Serve'],
    times:[0,15],ingredients:['thoda sa ghee'],duration:25,scope:'family',media:true})
  assert.equal(recipe.steps[0].endTimeSec,15)
  assert.equal(recipe.steps[0].ingredients[0].cue,'thoda sa')
  assert.equal(recipe.steps[0].heat,'low')
  assert.equal(recipe.steps[1].endTimeSec,25)
  assert.equal('media' in recipe,false)
})
test('JumpStepIntent uses the linked session, never Alexa session attributes',async t=>{
  const state={recipeId:'gajar-halwa-001',currentStep:1,version:'a'}
  t.mock.method(globalThis,'fetch',async (_,opts)=>{
    const body=JSON.parse(opts.body)
    if(body.action==='move') {
      assert.equal(body.version,'a')
      assert.equal(body.requestId,'test')
      state.currentStep=body.currentStep
    }
    return Response.json(state)
  })
  const jump=step=>echoVoice({recipeTable:'demo'},{sub:'test',family:'f'},
    {intent:'JumpStepIntent',request:'test',step})
  assert.match((await jump('2')).story,/Step 2 of 5/)
  assert.match((await jump('20')).story,/Choose a step/)
})
test('completed speech runs extraction, stores timestamps, then creates one scoped feed post',async t=>{
  const job={id:'1'.repeat(32),family:'f',bucket:'b',status:'TRANSCRIBING',submitted:true,
    duration:30,publication:{author:'owner',visibility:'family',id:'post'},save:async()=>{}}
  t.mock.method(Job,'findOneAndUpdate',async()=>job)
  const events=[]
  t.mock.method(globalThis,'fetch',async (_,opts)=>{
    events.push(JSON.parse(opts.body))
    return Response.json({})
  })
  t.mock.method(Post,'updateOne',async (_,update)=>events.push(update.$setOnInsert))
  const jobs=jobService({bucket:'b',family:'f'},null,async action=>{
    if(action==='poll')return {status:'COMPLETED',transcript:{words:[{text:'Stir'}]}}
    assert.equal(action,'recipe')
    return {title:'Chai',ingredients:[],steps:[{time:5,text:'Stir'}]}
  })
  await jobs.processOne()
  assert.equal(job.status,'PUBLISHING')
  await jobs.processOne()
  assert.equal(job.status,'COMPLETED')
  assert.equal(events[0].steps[0].startTimeSec,5)
  assert.equal(events[1].scope,'family')
  assert.equal(events[1].media,false)
})
