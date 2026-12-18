import mongoose from 'mongoose'

const { Schema } = mongoose
const model = (name, fields) => mongoose.model(name, new Schema({ _id: String, bucket: String, ...fields }, { timestamps: true }))
export const Member = model('KitchenMember', { name: String, family: String, following: [String], saves: [String],
  inbox: {type: Boolean, default: true}, relatives: [{name:String, relation:String, memory:String, parent:String}] })
export const Post = model('KitchenPost', { family: String, author: String, title: String, memory: String, region: String,
  ingredients: [String], steps: [String], times: [Number], cover: String, scope: String, media: Boolean, job: String,
  parent: String, credit: String, kind: String, challenge: String, likes: [String],
  comments: [{ author: String, text: String, at: Date }] })
export const Message = model('KitchenMessage', { from: String, to: String, body: String })
