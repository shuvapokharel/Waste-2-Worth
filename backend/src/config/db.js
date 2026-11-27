import mongoose from 'mongoose'

export async function connectDatabase() {
  const uri = process.env.MONGODB_URI
  if (!uri) throw new Error('MONGODB_URI is not set. Add your MongoDB connection string to backend/.env.')
  try {
    await mongoose.connect(uri)
  } catch (error) {
    if (error.code === 18 || error.codeName === 'AuthenticationFailed' || /bad auth/i.test(error.message)) {
      throw new Error('MongoDB authentication failed. Check the Atlas Database Access username and password, and URL-encode special characters in the password.')
    }
    throw error
  }
  console.log('Connected to MongoDB')
}