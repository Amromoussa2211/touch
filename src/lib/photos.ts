/**
 * The stock team photos the forms offer as a second option next to a real upload.
 * One list, so the admin form, the owner form and the server-side check cannot drift apart.
 */
export const TEAM_PHOTOS = [
  "/photos/team1.jpg",
  "/photos/team2.jpg",
  "/photos/team3.jpg",
  "/photos/team4.jpg",
  "/photos/team5.jpg",
  "/photos/team6.jpg",
  "/photos/salma.jpg",
];

export function isTeamPhoto(url: string): boolean {
  return TEAM_PHOTOS.includes(url);
}
