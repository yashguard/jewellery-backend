import mongoose from "mongoose";
import { config } from "../config/config.js";

export const connectDB = async () => {
  // Propagate startup failures instead of starting an API with no database.
  await mongoose.connect(config.mongodb.url);
  console.log("Database connection successfully !");
};

export const isDatabaseReady = () => mongoose.connection.readyState === 1;
export const disconnectDB = () => mongoose.disconnect();
