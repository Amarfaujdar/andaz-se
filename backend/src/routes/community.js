import express from 'express'
import { Member,Post,Message } from '../models/Community.js'
import { createHash, randomUUID } from 'node:crypto'
import { S3Client, GetObjectCommand } from '@aws-sdk/client-s3'
import { pipeline } from 'node:stream/promises'
import Job from '../models/ProcessingJob.js'
import { matches } from '../services/accounts.js'

const clean = (v, n=300) => typeof v === 'string' ? v.trim().slice(0,n) : ''
const lines = list => Array.isArray(list) ? list.slice(0,100).map(t=>clean(t)).filter(Boolean) : []
const sample = id => /^sample-[0-5]$/.test(id)
const key = (...parts) => createHash('sha256').update(JSON.stringify(parts)).digest('hex').slice(0,32)

export function community(config, auth) {
  const r=express.Router()
  const bucket=config.bucket
  const s3=new S3Client({profile:config.profile,region:config.awsRegion})
  r.use(express.json({limit:'128kb'}))
  r.use(async (req,res,next)=>{
    res.set('Cache-Control','private, no-store')
    if (auth && req.method !== 'GET' && req.get('origin') !== config.origin) return res.sendStatus(403)
    const account=auth ? await auth.identity(req) :
      matches(req.get('authorization'),'Bearer '+config.accessToken) ? {family:config.family,sub:'dev'} : null
    if (!account) return res.sendStatus(401)
    const {family,sub}=account
    const id=key(bucket,family,sub)
    req.me=await Member.findById(id) || await Member.findOneAndUpdate({_id:id},{$setOnInsert:{bucket,family,name:'Home cook '+id.slice(0,4)}},{upsert:true,returnDocument:'after'})
    req.scope={bucket,$or:[{scope:'public'},{family}]}
    next()
  })

  r.get('/',async ({me,scope},res)=>{
    const posts=await Post.find(scope).sort({createdAt:-1}).limit(150).lean()
    const messages=await Message.find({bucket,$or:[{from:me.id},{to:me.id}]}).sort({createdAt:-1}).limit(100).lean()
    const ids=[...me.following,...posts.flatMap(p=>[p.author,...p.comments.map(c=>c.author)]),...messages.flatMap(m=>[m.from,m.to])]
    const people=await Member.find({bucket,$or:[{family:me.family},{_id:{$in:ids}},{following:me.id}]}).select('name family inbox following').lean()
    const counts=await Member.aggregate([{$match:{bucket}},{$unwind:'$following'},{$group:{_id:'$following',n:{$sum:1}}}])
    res.json({me:me.id,saved:me.saves,following:me.following,relatives:me.relatives,
      people:people.map(p=>({id:p._id,name:p.name,inbox:p.inbox,family:p.family===me.family,
        followsYou:p.following.includes(me.id),followers:counts.find(c=>c._id===p._id)?.n||0})),
      posts:posts.map(({_id,likes,family,bucket,job,__v,...p})=>({...p,id:_id,count:likes.length,liked:likes.includes(me.id),
        ...(family===me.family && {job})})),messages:messages.reverse()})
  })
  r.post('/profile',async ({me,body},res)=>{
    if(clean(body.name,45)) me.name=clean(body.name,45)
    if(typeof body.inbox==='boolean') me.inbox=body.inbox
    if(body.remove) me.relatives.pull(clean(body.remove))
    if(clean(body.relative,45) && me.relatives.length<40) me.relatives.push({name:clean(body.relative,45),
      relation:clean(body.relation,40),memory:clean(body.memory,500),parent:clean(body.parent,24)})
    await me.save()
    res.sendStatus(204)
  })
  r.post('/post',async ({me,body:b,scope},res)=>{
    const publish=b.scope==='public'
    if((publish && b.consent!==true) || (b.media && b.mediaConsent!==true)) return res.sendStatus(403)
    const parent=clean(b.parent,40)
    const source=parent && !sample(parent) ? await Post.findOne({...scope,_id:parent}) : null
    if(parent && !sample(parent) && (!source || (publish && source.scope!=='public'))) return res.sendStatus(403)
    const job=b.job && await Job.findOne({bucket,family:me.family,_id:clean(b.job,32),status:'COMPLETED'})
    if((b.job || b.media) && !job?.recipe?.title) return res.sendStatus(409)
    const recipe=job?.recipe
    const title=recipe?.title || clean(b.title,100)
    const steps=recipe ? recipe.steps.map(s=>s.text) : lines(b.steps)
    const ingredients=recipe ? recipe.ingredients.map(i=>i.text) : lines(b.ingredients)
    if(!title || !steps.length) return res.sendStatus(400)
    const post=await Post.create({_id:randomUUID(),bucket,author:me.id,family:me.family,scope:publish?'public':'family',
      title,ingredients,steps,times:recipe?.steps.map(s=>s.time),memory:clean(b.memory,900),region:clean(b.region,60),
      job:job?.id,media:b.media===true,parent,credit:source?.title || parent,kind:b.kind==='recreation'?'recreation':parent?'remix':'recipe',
      challenge:clean(b.challenge,70),cover:clean(b.cover,15)})
    res.json({id:post.id})
  })
  r.post('/action',async ({body,me,scope},res)=>{
    const id=clean(body.id,50), action=body.action
    const update=(field)=>({[body.on===true?'$addToSet':'$pull']:{[field]:id}})
    if(action==='follow' || action==='message'){
      const target=await Member.findOne({_id:id,bucket})
      if(!target || id===me.id) return res.sendStatus(404)
      if(action==='follow') await Member.updateOne({_id:me.id},update('following'))
      else {
        if(!target.inbox || !clean(body.text,1000)) return res.sendStatus(403)
        await Message.create({_id:randomUUID(),bucket,from:me.id,to:id,body:clean(body.text,1000)})
      }
    }else{
      const match={...scope,_id:id}
      if(!await Post.exists(match)) return res.sendStatus(404)
      if(action==='save') await Member.updateOne({_id:me.id},update('saves'))
      else if(action==='like') await Post.updateOne(match,{[body.on===true?'$addToSet':'$pull']:{likes:me.id}})
      else if(action==='comment' && clean(body.text,500)) await Post.updateOne(match,{$push:{comments:{$each:[{author:me.id,text:clean(body.text,500),at:new Date()}],$slice:-150}}})
      else if(action==='delete') {
        if(!(await Post.deleteOne({...match,author:me.id})).deletedCount)return res.sendStatus(403)
      }
      else if(action==='private') {
        if(!(await Post.updateOne({...match,author:me.id},{scope:'family',media:false})).matchedCount)return res.sendStatus(403)
      }
      else return res.sendStatus(400)
    }
    res.sendStatus(204)
  })
  r.get('/video/:id',async ({params,scope,me},res)=>{
    const post=await Post.findOne({...scope,_id:params.id,media:true})
    if(!post && !/^[a-f0-9]{32}$/.test(params.id))return res.sendStatus(404)
    const job=await Job.findOne({bucket,family:post?.family||me.family,_id:post?.job||params.id,status:'COMPLETED'})
    if(!job) return res.sendStatus(404)
    const ranges=res.req.range(job.size)
    if(ranges===-1 || ranges===-2) return res.set('Content-Range','bytes */'+job.size).sendStatus(416)
    const first=ranges?.type==='bytes'?ranges[0]:null
    const Range=first ? 'bytes='+first.start+'-'+first.end : undefined
    const stream=await s3.send(new GetObjectCommand({Bucket:bucket,Key:'clips/'+job.family+'/'+job.id+'.mp4',Range}))
    res.set('Accept-Ranges','bytes')
    if(stream.ContentRange)res.status(206).set('Content-Range',stream.ContentRange)
    res.type('video/mp4').set('Content-Length',String(stream.ContentLength))
    await pipeline(stream.Body,res)
  })
  return r
}
