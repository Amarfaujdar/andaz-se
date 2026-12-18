import mongoose from 'mongoose'

const word = new mongoose.Schema({
  text: String, start: Number, end: Number, confidence: Number,
}, { _id: false })

const recipeLine = new mongoose.Schema({
  end: Number, quote: String, optional: Boolean, review: Boolean,
  text: String, time: Number,
}, { _id: false })

const schema = new mongoose.Schema({
  _id: String,
  family: { type: String, required: true },
  bucket: { type: String, required: true },
  publication: { author:String, visibility:{type:String,enum:['family','public']}, id:String },
  sha256: { type: String, required: true },
  size: Number,
  language: { type: String, enum: ['hi-IN', 'en-IN'] },
  status: {
    type: String,
    enum: ['UPLOADING', 'UPLOADED', 'TRANSCRIBING', 'EXTRACTING', 'PUBLISHING', 'COMPLETED', 'FAILED', 'DELETING'],
    default: 'UPLOADING',
  },
  duration: Number,
  hasVideo: {type:Boolean,default:true},
  hasAudio: { type: Boolean, default: true },
  confirmedAt: Date,
  expiresAt: Date,
  nextRunAt: Date,
  startedAt: Date,
  submitted: Boolean,
  attempts: { type: Number, default: 0 },
  error: String,
  failedStage: String,
  english: {type: [word], default: undefined},
  transcript: { text: String, words: { type: [word], default: undefined } },
  leaseUntil: Date,
  readings: { type: [new mongoose.Schema({
    offset: Number, grams: Number, celsius: Number, capturedAt: Number, device: String, simulated: Boolean,
  }, { _id: false })], default: undefined },
  events: { type: [new mongoose.Schema({
    stepIndex: Number, time: Number, action: String, ingredient: String, estimate: String, speech: String, speechTime: Number,
    confirmed: String,
  }, { _id: false })], default: undefined },
  recipe: {
    title: String,
    source: String,
    ingredients: { type: [recipeLine], default: undefined },
    steps: { type: [recipeLine], default: undefined },
    note: String,
  },
}, { timestamps: true, optimisticConcurrency: true })

schema.index({ family: 1, bucket: 1, sha256: 1, language: 1 }, { unique: true })
schema.index({ family: 1, bucket: 1, status: 1, nextRunAt: 1 })

schema.index({ bucket: 1, status: 1, nextRunAt: 1, leaseUntil: 1 })

export default mongoose.model('ProcessingJob', schema)
