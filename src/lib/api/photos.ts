import { ApiError, getValidAccessToken } from "@/lib/api/client";
import { API_BASE_URL, ASSESSMENT_KEY } from "@/lib/api/config";
import { File, UploadType } from "expo-file-system";

export type UploadPhotoResponse = { id: string; url: string };

export async function uploadPhoto(
  localUri: string,
): Promise<UploadPhotoResponse> {
  const accessToken = await getValidAccessToken();

  const file = new File(localUri);
  const result = await file.upload(`${API_BASE_URL}/photos`, {
    httpMethod: "POST",
    uploadType: UploadType.MULTIPART,
    fieldName: "file",
    headers: {
      "X-Assessment-Key": ASSESSMENT_KEY!,
      Authorization: `Bearer ${accessToken}`,
    },
  });

  if (result.status >= 200 && result.status < 300) {
    return JSON.parse(result.body) as UploadPhotoResponse;
  }

  const body = (() => {
    try {
      return JSON.parse(result.body);
    } catch {
      return {};
    }
  })();

  // Header casing isn't guaranteed here (this comes back from a native
  // upload task, not a fetch Response), so check both.
  const retryAfterHeader = result.headers["Retry-After"] ?? result.headers["retry-after"];
  const retryAfterSeconds = retryAfterHeader ? Number(retryAfterHeader) : undefined;

  throw new ApiError(result.status, body, retryAfterSeconds);
}
