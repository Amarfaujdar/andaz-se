import mongoose from 'mongoose'

const { Schema } = mongoose
const model = (name, fields) =>
  mongoose.model(name, new Schema({ _id: String, bucket: String, ...fields }, { timestamps: true }))
export const Member = model('KitchenMember', {
  name: String,
  avatar: String,
  family: String,
  following: [String],
  saves: [String],
  inbox: { type: Boolean, default: true },
  relatives: [{ photo: String, name: String, relation: String, memory: String, parent: String }],
})
export const Post = model('KitchenPost', {
  family: String,
  author: String,
  title: String,
  memory: String,
  region: String,
  ingredients: [String],
  steps: [String],
  times: [Number],
  structured: Boolean,
  cover: String,
  scope: String,
  media: Boolean,
  job: String,
  parent: String,
  credit: String,
  kind: String,
  challenge: String,
  likes: [String],
  comments: [{ author: String, text: String, at: Date }],
})
const room = new Schema({ _id: String, host: String, step: Number, expires: { type: Date, expires: 0 } })
export const Session = mongoose.model('CookingRoom', room)
export const Message = model('KitchenMessage', { from: String, to: String, body: String })
