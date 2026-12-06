import Joi from "joi";
import dotenv from "dotenv";
import { serverEnums } from "./enum.js";

// Hosted variables take precedence over local dotenv files. Keep development
// as the default for the existing `npm run dev` workflow.
const developmentMode = process.env.NODE_ENV || serverEnums.DEVELOPMENT;

dotenv.config({
  path: developmentMode === serverEnums.PRODUCTION ? ".env" : ".env.dev",
});

const envVarsSchema = Joi.object({
  PORT: Joi.number().default(3000),
  MONGODB_URL: Joi.string().trim().description("Mongodb url"),
  ADDITIONAL_CLIENT_URLS: Joi.string().allow("").default(""),
  CLIENT_URL: Joi.string().trim().description("Client url"),
  BASE_URL: Joi.string().trim().description("Base URL"),
  SERVER_URL: Joi.string().trim().description("Server url"),
  JWT_SECRET_KEY: Joi.string()
    .description("Jwt secret key")
    .default("JwtSecretKEyHere"),

  SMTP_HOST: Joi.string().description("server that will send the emails"),
  SMTP_PORT: Joi.number().description("port to connect to the email server"),
  SMTP_USERNAME: Joi.string().description("username for email server"),
  SMTP_PASSWORD: Joi.string().description("password for email server"),
  EMAIL_FROM: Joi.string().description(
    "the from field in the emails sent by the app",
  ),

  SENDGRID_KEY: Joi.string().description("sendgrid api key"),

  GOOGLE_CLIENT_ID: Joi.string().description("google client id"),
  GOOGLE_CLIENT_SECRET: Joi.string().description("google client secret"),
  GOOGLE_REDIRECT_URL: Joi.string().description("google redirect url"),

  CLOUDINARY_CLOUD_NAME: Joi.string().description("cloudinary cloud name"),
  CLOUDINARY_API_KEY: Joi.string().description("cloudinary api key"),
  CLOUDINARY_API_SECRET: Joi.string().description("cloudinary api secret"),
  CLOUDINARY_FOLDER_NAME: Joi.string().description("cloudinary folder name"),

  ADMIN_EMAIL: Joi.string().description("administrator email"),

  // ============================================================

  RAZORPAY_KEY_ID: Joi.string().description("razorpay key id"),
  RAZORPAY_KEY_SECRET: Joi.string().description("razorpay key secret"),
}).unknown();

const { value: envVars, error } = envVarsSchema
  .prefs({ errors: { label: "key" } })
  .validate(process.env);

if (error) {
  // Joi's error object can contain secret values; report variable names only.
  throw new Error(
    `Invalid environment configuration: ${error.details.map((detail) => detail.path.join(".")).join(", ")}`,
  );
}

console.log({
  mode: developmentMode,
});

export const config = {
  port: envVars.PORT,
  mongodb: {
    url: envVars.MONGODB_URL,
    options: {
      useNewUrlParser: true,
      useUnifiedTopology: true,
    },
  },
  admin: {
    email: envVars.ADMIN_EMAIL,
  },
  base_url: envVars.BASE_URL,
  server_url: envVars.SERVER_URL,
  client_url: envVars.CLIENT_URL,
  // Keep the old frontend allowed while the new frontend is verified.
  client_urls: [...new Set(
    [envVars.CLIENT_URL, ...envVars.ADDITIONAL_CLIENT_URLS.split(",")]
      .filter(Boolean)
      .map((origin) => origin.trim().replace(/\/+$/, ""))
      .filter(Boolean),
  )],
  jwt: {
    secret_key: envVars.JWT_SECRET_KEY,
  },
  google: {
    client_id: envVars.GOOGLE_CLIENT_ID,
    client_secret: envVars.GOOGLE_CLIENT_SECRET,
    redirect_url: envVars.GOOGLE_REDIRECT_URL,
  },
  email: {
    smtp: {
      host: envVars.SMTP_HOST,
      port: envVars.SMTP_PORT,
      auth: {
        user: envVars.SMTP_USERNAME,
        pass: envVars.SMTP_PASSWORD,
      },
    },
    from: envVars.EMAIL_FROM,
    sendgridApiKey: envVars.SENDGRID_KEY,
  },
  cloudinary: {
    cloudName: envVars.CLOUDINARY_CLOUD_NAME,
    apiKey: envVars.CLOUDINARY_API_KEY,
    apiSecret: envVars.CLOUDINARY_API_SECRET,
    cloudFolderName: envVars.CLOUDINARY_FOLDER_NAME,
  },
  // ============================================================
  razorpay: {
    key_id: envVars.RAZORPAY_KEY_ID,
    key_secret: envVars.RAZORPAY_KEY_SECRET,
  },
};
