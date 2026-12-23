import { Account, Client, TablesDB } from "appwrite";

const endpoint = process.env.NEXT_PUBLIC_APPWRITE_ENDPOINT;
const projectId = process.env.NEXT_PUBLIC_APPWRITE_PROJECT_ID;

export const isAppwriteConfigured = Boolean(endpoint && projectId);
export const appwriteClient = new Client()
  .setEndpoint(endpoint || "https://cloud.appwrite.io/v1")
  .setProject(projectId || "missing-project-id");

export const account = new Account(appwriteClient);
export const tables = new TablesDB(appwriteClient);

export const HABITFLOW_DATABASE_ID = process.env.NEXT_PUBLIC_APPWRITE_DATABASE_ID || "classshare-db";
export const HABITS_TABLE_ID = "hf_habits";
export const LOGS_TABLE_ID = "hf_logs";
export const GOALS_TABLE_ID = "hf_goals";