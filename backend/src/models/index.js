import mongoose from 'mongoose'

const {Schema, model} = mongoose
const options = {timestamps: true, strict: false, minimize: false}

const userSchema = new Schema({
  id: {type: String, required: true, unique: true},
  role: {type: String, enum: ['customer', 'business', 'org'], required: true},
  name: {type: String, required: true, trim: true},
  contact: {type: String, required: true, trim: true},
  email: {type: String, required: true, unique: true, lowercase: true, trim: true},
  phone: {type: String, required: true, unique: true},
  passwordHash: {type: String, required: true, select: false},
  profile: {type: Schema.Types.Mixed, default: {}}
}, options)

const entity = (name, fields = {}) => model(name, new Schema({
  id: {type: String, required: true, unique: true},
  ...fields
}, options))
const listingImageSchema = new Schema({
  url: {type: String, required: true},
  publicId: {type: String, required: true}
}, {_id: false})

export const User = model('User', userSchema)
export const Listing = entity('Listing', {
  bizId: {type: String, required: true, index: true},
  status: {type: String, default: 'active'},
  cat: {type: String},
  qty: {type: Number},
  dest: {type: String},
  type: {type: String, enum: ['sale', 'donation', 'compost']},
  compostStatus: {type: String, enum: ['available', 'claimed', 'scheduled', 'collected']},
  compostOrgId: {type: String, index: true},
  compostOrg: {type: String},
  compostSlot: {type: String},
  compostClaimedAt: {type: Number},
  compostScheduledAt: {type: Number},
  compostCollectedAt: {type: Number},
  productImages: {type: [listingImageSchema], default: []},
  foodConditionImage: listingImageSchema,
  labelImage: listingImageSchema,
  manualDates: {
    manufacturingDate: Date,
    expiryDate: Date,
    bestBeforeDate: Date,
    useByDate: Date
  },
  labelData: {
    productName: String,
    ingredients: {type: [String], default: []},
    manufacturingDate: Date,
    expiryDate: Date,
    bestBeforeDate: Date,
    useByDate: Date,
    batchNumber: String,
    storageInstructions: String,
    netWeight: String,
    extractedText: String,
    dateEvidence: Schema.Types.Mixed,
    ocrStatus: String,
    ocrMessage: String,
    interpretationStatus: String,
    interpretationMessage: String
  },
  aiInspection: {
    moldDetected: Boolean,
    discolorationDetected: Boolean,
    textureAbnormality: Boolean,
    visibleContamination: Boolean,
    riskLevel: {type: String, enum: ['Low', 'Medium', 'High', 'Unverified']},
    confidence: Number,
    observations: {type: [String], default: []},
    recommendation: String,
    analysisStatus: {type: String, enum: ['completed', 'unavailable', 'failed']},
    inspectedAt: Date
  },
  dateVerification: {
    manufacturingDateStatus: String,
    expiryDateStatus: String,
    bestBeforeDateStatus: String,
    useByDateStatus: String,
    overallStatus: String,
    manuallyConfirmed: {type: Boolean, default: false},
    verifiedAt: Date
  },
  foodReview: {
    status: {type: String, enum: ['not_required', 'pending', 'approved'], default: 'not_required'},
    reasons: {type: [String], default: []},
    reviewedBy: String,
    reviewedAt: Date,
    note: String
  },
  distributionBlocked: {type: Boolean, default: false, index: true}
})
export const Order = entity('Order', {
  custId: {type: String, required: true, index: true},
  lid: {type: String, required: true, index: true},
  status: {type: String, enum: ['reserved', 'confirmed', 'ready', 'out for delivery', 'completed', 'cancelled'], default: 'reserved'},
  statusHistory: {type: [Schema.Types.Mixed], default: []},
  prog: {type: Number, default: 0},
  rider: {type: Schema.Types.Mixed},
  doneAt: {type: Number}
})
export const Donation = entity('Donation', {
  bizId: {type: String, required: true, index: true},
  orgId: {type: String, index: true},
  lid: {type: String, required: true, index: true},
  name: {type: String},
  cat: {type: String},
  unit: {type: String},
  biz: {type: String},
  org: {type: String},
  q: {type: Number},
  q0: {type: Number},
  dl: {type: String},
  status: {type: String, enum: ['offered', 'accepted', 'scheduled', 'packed', 'dispatched', 'collected', 'discrepancy', 'rejected'], default: 'offered', index: true},
  dest: {type: String},
  src: {type: String},
  rejections: {type: [Schema.Types.Mixed], default: []},
  bizAddress: {type: String},
  slot: {type: String},
  collectionMode: {type: String, enum: ['pickup', 'delivery']},
  collectionAddress: {type: String},
  code: {type: String},
  tries: {type: Number, default: 0},
  locked: {type: Boolean, default: false},
  verified: {type: Boolean, default: false},
  verifiedAt: {type: Number},
  act: {type: Number},
  doneAt: {type: Number},
  dispatch: {type: String, enum: ['scheduled', 'packed', 'dispatched']},
  dispatchedAt: {type: Number},
  prog: {type: Number}
})
export const Review = entity('Review', {fromId: {type: String, required: true, index: true}, toBizId: {type: String, required: true, index: true}})
export const Notification = entity('Notification', {uid: {type: String, required: true, index: true}, read: {type: Boolean, default: false}})
export const MediaAsset = entity('MediaAsset', {
  bizId: {type: String, required: true, index: true},
  kind: {type: String, enum: ['product', 'condition', 'label'], required: true},
  url: {type: String, required: true},
  publicId: {type: String, required: true, unique: true},
  aiInspection: Schema.Types.Mixed,
  labelData: Schema.Types.Mixed
})