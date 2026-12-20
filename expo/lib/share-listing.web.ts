export async function shareListing(id: string, title: string): Promise<boolean> {
  const url = new URL("/item/" + encodeURIComponent(id), window.location.origin).href;
  if (navigator.share) {
    await navigator.share({ title, text: title, url });
    return false;
  }
  await navigator.clipboard.writeText(url);
  return true;
}
