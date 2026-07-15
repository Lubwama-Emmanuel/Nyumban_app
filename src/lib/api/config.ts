export const API_BASE_URL = "https://nyumban-assessment-0000d50c027d.herokuapp.com";

export const ASSESSMENT_KEY = process.env.EXPO_PUBLIC_ASSESSMENT_KEY;

if (!ASSESSMENT_KEY) {
  throw new Error(
    "Missing EXPO_PUBLIC_ASSESSMENT_KEY — copy .env.example to .env and set your assessment key."
  );
}
