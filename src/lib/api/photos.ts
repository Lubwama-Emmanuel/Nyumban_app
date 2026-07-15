import { apiUpload } from "@/lib/api/client";

export type UploadPhotoResponse = { id: string; url: string };

export function uploadPhoto(localUri: string): Promise<UploadPhotoResponse> {
  const form = new FormData();
  form.append("file", {
    uri: localUri,
    name: "photo.jpg",
    type: "image/jpeg",
  } as unknown as Blob);
  return apiUpload<UploadPhotoResponse>("/photos", form);
}
