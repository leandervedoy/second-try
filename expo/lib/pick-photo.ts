import { requireOptionalNativeModule } from "expo";
import { Platform } from "react-native";

import { createPhotoUpload } from "./api.gen";

// The picker is a native part: an app installed before it was added does not have it yet.
export const photoPickerAvailable = Platform.OS === "web" || requireOptionalNativeModule("ExponentImagePicker") != null;

export type PickedPhoto = { uri: string; contentType: "image/jpeg" | "image/png" | "image/webp" };

export async function pickPhoto(): Promise<PickedPhoto | null> {
  if (!photoPickerAvailable) return null;
  const ImagePicker = require("expo-image-picker") as typeof import("expo-image-picker");
  const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], quality: 0.6 });
  const asset = result.canceled ? undefined : result.assets[0];
  if (!asset) return null;
  const type = asset.mimeType === "image/png" || asset.mimeType === "image/webp" ? asset.mimeType : "image/jpeg";
  return { uri: asset.uri, contentType: type };
}

/** Uploads a picked photo to Vedoy's storage and returns where it was saved. */
export async function uploadPhoto(photo: PickedPhoto): Promise<string> {
  const { path, uploadUrl } = await createPhotoUpload({ contentType: photo.contentType });
  const blob = await (await fetch(photo.uri)).blob();
  const response = await fetch(uploadUrl, { method: "PUT", headers: { "Content-Type": photo.contentType }, body: blob });
  if (!response.ok) throw new Error("upload failed");
  return path;
}
